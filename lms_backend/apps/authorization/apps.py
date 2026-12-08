from django.apps import AppConfig


class AuthorizationConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'apps.authorization'
    verbose_name = '权限与角色'

    def ready(self):
        import core.checks  # noqa: F401
