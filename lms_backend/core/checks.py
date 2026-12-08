"""Django system checks enforcing architectural invariants across backend and frontend."""

from __future__ import annotations

import ast
import re
from pathlib import Path

from django.apps import apps as django_apps
from django.core.checks import Error, register

BACKEND_ROOT = Path(__file__).resolve().parents[1]
APPS_ROOT = BACKEND_ROOT / 'apps'
FRONTEND_SRC_ROOT = BACKEND_ROOT.parent / 'lms_frontend' / 'src'


def _iter_view_files() -> list[Path]:
    result: list[Path] = []
    for path in sorted(APPS_ROOT.rglob('*.py')):
        rel_parts = path.relative_to(APPS_ROOT).parts
        if 'migrations' in rel_parts or 'tests' in rel_parts or '__pycache__' in rel_parts:
            continue
        if path.name.startswith('test_'):
            continue
        if 'views' in rel_parts or path.name == 'views.py' or path.name.endswith('_views.py'):
            result.append(path)
    return result


@register()
def check_views_use_core_responses(app_configs=None, **kwargs):
    """Enforce API views wrap responses via core.responses instead of raw Response/JsonResponse."""
    errors: list[Error] = []
    for path in _iter_view_files():
        source = path.read_text(encoding='utf-8')
        tree = ast.parse(source, filename=str(path))
        rel_path = path.relative_to(BACKEND_ROOT)
        for node in ast.walk(tree):
            if not isinstance(node, ast.ImportFrom):
                continue
            if node.module == 'rest_framework.response' and any(a.name == 'Response' for a in node.names):
                errors.append(Error(
                    f'{rel_path}:{node.lineno} 直接导入 rest_framework.response.Response',
                    hint='请统一使用 core.responses。',
                    id='lms.E001',
                ))
            if node.module == 'django.http' and any(a.name == 'JsonResponse' for a in node.names):
                errors.append(Error(
                    f'{rel_path}:{node.lineno} 直接导入 django.http.JsonResponse',
                    hint='请统一使用 core.responses。',
                    id='lms.E001',
                ))
    return errors


_HTTP_METHOD_NAMES = {'get', 'post', 'put', 'patch', 'delete'}


@register()
def check_views_declare_extend_schema(app_configs=None, **kwargs):
    """Enforce DRF APIView HTTP handlers declare @extend_schema for OpenAPI parity."""
    errors: list[Error] = []
    for path in _iter_view_files():
        if path.name == 'base.py':
            continue
        source = path.read_text(encoding='utf-8')
        tree = ast.parse(source, filename=str(path))
        rel_path = path.relative_to(BACKEND_ROOT)
        for node in tree.body:
            if not isinstance(node, ast.ClassDef):
                continue
            class_decs = [ast.unparse(dec) for dec in node.decorator_list]
            if any('extend_schema' in dec for dec in class_decs):
                continue
            for item in node.body:
                if not isinstance(item, ast.FunctionDef) or item.name not in _HTTP_METHOD_NAMES:
                    continue
                decorators = [ast.unparse(dec) for dec in item.decorator_list]
                if not any('extend_schema' in dec for dec in decorators):
                    errors.append(Error(
                        f'{rel_path}:{item.lineno} {node.name}.{item.name} 缺少 @extend_schema 装饰器',
                        hint='请为 DRF 视图的 HTTP 方法添加 drf_spectacular.utils.extend_schema。',
                        id='lms.E006',
                    ))
    return errors


def _declared_django_permission_codes() -> set[str]:
    declared: set[str] = set()
    for app_config in django_apps.get_app_configs():
        for model in app_config.get_models():
            app_label = model._meta.app_label
            model_name = model._meta.model_name
            for action in model._meta.default_permissions:
                declared.add(f'{app_label}.{action}_{model_name}')
            for codename, _label in model._meta.permissions:
                declared.add(f'{app_label}.{codename}')
    return declared


def _parse_ts_object_keys(ts_path: Path, const_name: str) -> set[str] | None:
    if not ts_path.exists():
        return None
    content = ts_path.read_text(encoding='utf-8')
    match = re.search(rf'const\s+{re.escape(const_name)}[^=]*=\s*\{{(.*?)\n\}};', content, re.S)
    if not match:
        return None
    body = match.group(1)
    quoted = set(re.findall(r"^\s*['\"]([^'\"]+)['\"]\s*:", body, re.M))
    bare = set(re.findall(r'^\s*([a-z][a-z0-9_]*)\s*:\s*\{', body, re.M))
    return quoted | bare


@register()
def check_authorization_registry_consistency(app_configs=None, **kwargs):
    """Enforce backend authorization registry parity with Django models and frontend types/labels."""
    from apps.authorization.registry import (
        ASSIGNABLE_CUSTOM_CODES,
        ASSIGNABLE_MODEL_BY_APP,
        ASSIGNABLE_PERMISSION_CODES,
        PERMISSION_IMPLIES,
    )

    errors: list[Error] = []

    declared = _declared_django_permission_codes()
    undeclared_custom = sorted(set(ASSIGNABLE_CUSTOM_CODES) - declared)
    if undeclared_custom:
        errors.append(Error(
            f'ASSIGNABLE_CUSTOM_CODES 包含未在模型声明的权限码: {undeclared_custom}',
            hint='在对应模型 Meta.permissions 声明并生成迁移，或从 ASSIGNABLE_CUSTOM_CODES 移除。',
            id='lms.E002',
        ))

    invalid_implies = sorted({
        code
        for src, targets in PERMISSION_IMPLIES.items()
        for code in (src, *targets)
        if code not in ASSIGNABLE_PERMISSION_CODES
    })
    if invalid_implies:
        errors.append(Error(
            f'PERMISSION_IMPLIES 引用了未注册的权限码: {invalid_implies}',
            id='lms.E005',
        ))

    presentation_path = FRONTEND_SRC_ROOT / 'features' / 'authorization' / 'lib' / 'permission-presentation.ts'
    if presentation_path.exists():
        module_keys = _parse_ts_object_keys(presentation_path, 'MODULE_PRESENTATION') or set()
        missing_modules = sorted({c.split('.', 1)[0] for c in ASSIGNABLE_PERMISSION_CODES} - module_keys)
        if missing_modules:
            errors.append(Error(
                f'permission-presentation.ts MODULE_PRESENTATION 缺少模块标签: {missing_modules}',
                id='lms.E004',
            ))

        resource_keys = _parse_ts_object_keys(presentation_path, 'RESOURCE_LABELS') or set()
        missing_resources = sorted({f'{app}.{model}' for app, model in ASSIGNABLE_MODEL_BY_APP.items()} - resource_keys)
        if missing_resources:
            errors.append(Error(
                f'permission-presentation.ts RESOURCE_LABELS 缺少资源标签: {missing_resources}',
                id='lms.E004',
            ))

    return errors


def _extract_log_operation_action(node: ast.Call) -> str | None:
    action_node: ast.expr | None = None
    if isinstance(node.func, ast.Name) and node.func.id == 'log_operation':
        if len(node.args) >= 2:
            action_node = node.args[1]
    elif isinstance(node.func, ast.Attribute) and node.func.attr == 'log_operation':
        if len(node.args) >= 3:
            action_node = node.args[2]
    else:
        return None

    for kw in node.keywords:
        if kw.arg == 'action':
            action_node = kw.value
            break

    if isinstance(action_node, ast.Constant) and isinstance(action_node.value, str):
        return action_node.value
    return None


@register()
def check_log_operation_action_summaries(app_configs=None, **kwargs):
    """Enforce static @log_operation / ActivityLogService.log_operation actions exist in _OPERATION_ACTION_SUMMARIES."""
    from apps.activity_logs.services import _OPERATION_ACTION_SUMMARIES

    errors: list[Error] = []
    for path in sorted(APPS_ROOT.rglob('*.py')):
        rel_parts = path.relative_to(APPS_ROOT).parts
        if 'migrations' in rel_parts or 'tests' in rel_parts or '__pycache__' in rel_parts:
            continue
        if path.name.startswith('test_'):
            continue
        source = path.read_text(encoding='utf-8')
        tree = ast.parse(source, filename=str(path))
        rel_path = path.relative_to(BACKEND_ROOT)
        for node in ast.walk(tree):
            if not isinstance(node, ast.Call):
                continue
            action = _extract_log_operation_action(node)
            if action and action not in _OPERATION_ACTION_SUMMARIES:
                errors.append(Error(
                    f'{rel_path}:{node.lineno} @log_operation 使用了未在 _OPERATION_ACTION_SUMMARIES 注册的动作: {action!r}',
                    hint='请在 lms_backend/apps/activity_logs/services.py 的 _OPERATION_ACTION_SUMMARIES 中补充对应中文摘要模板。',
                    id='lms.E007',
                ))
    return errors
