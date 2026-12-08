/**
 * 步骤摘要工具：仅支持换行与加粗（strong/b/br）
 */
import { config } from '@/config/app-config';

/** 将 HTML 转为纯文本 */
export function plain(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const STEPS_ALLOWED_TAG_RE = /<(\/?(?:br|strong|b))\b[^<>]*>/gi;
const STEPS_PLACEHOLDERS: Record<string, string> = {
  br: '\0BR\0',
  strong: '\0STRONG_OPEN\0',
  b: '\0STRONG_OPEN\0',
  '/strong': '\0STRONG_CLOSE\0',
  '/b': '\0STRONG_CLOSE\0',
};

/** 清洗步骤摘要，仅保留裸 br / strong（剥掉全部属性，防 XSS） */
export function sanitizeStepsHtml(html: string): string {
  let text = (html || '').replace(/\0/g, '');
  while (true) {
    const stripped = text.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
    if (stripped === text) break;
    text = stripped;
  }

  const withBreaks = text
    .replace(/<!--[\s\S]*?-->/g, '')
    // 先剥除非白名单标签（暂留 div/p/br/strong/b），避免夹杂标签导致 </p> 与 <div> 重复生成 <br>
    .replace(/<\/?(?!(?:div|p|br|strong|b)\b)[a-zA-Z!?][^<>]*>/gi, '')
    // Chrome contentEditable 空行会生成 <div><br></div>，先归一化避免双换行
    .replace(/<(div|p)\b[^<>]*>\s*<br\s*\/?>\s*<\/\1\s*>/gi, '<$1></$1>')
    // 块级结束标签后面紧跟裸文本时补换行
    .replace(/<\/(?:div|p)\s*>(?!\s*(?:<(?:div|p|br)\b|$))/gi, '<br>')
    .replace(/<\/(?:div|p)\s*>/gi, '')
    .replace(/^\s*<(?:div|p)\b[^<>]*>/i, '')
    .replace(/<(?:div|p)\b[^<>]*>/gi, '<br>');

  return withBreaks
    .replace(STEPS_ALLOWED_TAG_RE, (_, tag: string) => STEPS_PLACEHOLDERS[tag.toLowerCase()] ?? '')
    .replace(/<\/?[a-zA-Z!?][^<>]*>/g, '')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\0BR\0/g, '<br>')
    .replace(/\0STRONG_OPEN\0/g, '<strong>')
    .replace(/\0STRONG_CLOSE\0/g, '</strong>')
    .replace(/(?:<br>\s*)+$/i, '')
    .trim();
}

/** 展示用步骤 HTML：清洗后将行内反引号转为 <code>（供列表卡片、详情侧栏、详情正文共用） */
export function formatStepsDisplayHtml(html: string): string {
  return sanitizeStepsHtml(html).replace(/`([^`\n]+)`/g, '<code>$1</code>');
}

/** 步骤富文本统一排版类名（对齐 index.css 语义 token，覆盖 br / strong / b / code） */
export const KNOWLEDGE_STEPS_CONTENT_CLASSNAME =
  '[&_b]:font-semibold [&_b]:text-foreground [&_strong]:font-semibold [&_strong]:text-foreground [&_br]:mt-1.5 [&_br]:block [&_br]:content-[""] [&_code]:rounded [&_code]:bg-muted [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[0.85em] [&_code]:text-foreground/80';

interface DocEmbedUrlRule {
  from: string;
  to: string;
}

function normalizePrefix(prefix: string): string {
  return prefix.trim().replace(/\/+$/, '');
}

function parseDocEmbedUrlRules(rawMap: string): DocEmbedUrlRule[] {
  return rawMap
    .split(',')
    .map((entry) => {
      const idx = entry.indexOf('=');
      if (idx <= 0) return null;
      const from = normalizePrefix(entry.slice(0, idx));
      const to = normalizePrefix(entry.slice(idx + 1));
      if (!from || !to) return null;
      return { from, to };
    })
    .filter((rule): rule is DocEmbedUrlRule => rule !== null)
    .sort((a, b) => b.from.length - a.from.length);
}

const DEFAULT_DOC_EMBED_URL_RULES = parseDocEmbedUrlRules(config.docEmbedUrlMap);

/** 按前缀映射将原文档链接转换为 iframe 嵌入链接（未命中则原样返回） */
export function rewriteDocEmbedUrl(url: string, rawMap?: string): string {
  const trimmed = (url || '').trim();
  if (!trimmed) return '';
  const rules = rawMap !== undefined ? parseDocEmbedUrlRules(rawMap) : DEFAULT_DOC_EMBED_URL_RULES;
  for (const { from, to } of rules) {
    if (!trimmed.startsWith(from)) continue;
    const nextChar = trimmed[from.length];
    if (nextChar !== undefined && nextChar !== '/' && nextChar !== '?' && nextChar !== '#')
      continue;
    return `${to}${trimmed.slice(from.length)}`;
  }
  return trimmed;
}

/** 构建文档 iframe URL；先按配置做前缀映射，编辑模式追加 mode=edit */
export function buildDocUrl(url: string, mode: 'view' | 'edit' = 'view'): string {
  const base = rewriteDocEmbedUrl(url);
  if (!base || mode === 'view') return base;
  return base.includes('?') ? `${base}&mode=edit` : `${base}?mode=edit`;
}

/**
 * 识别逗号/顿号分隔的多项短值（如多人授权、多负责人），不误拆长句。
 * 命中时返回去重后的短项数组，否则返回 null。
 */
export function parseMultiValueExtraField(value: string): string[] | null {
  const raw = (value || '').trim();
  if (!raw || /[\n。！？!?]/.test(raw)) return null;
  if (!/[,，、;；]/.test(raw)) return null;
  const parts = Array.from(
    new Set(
      raw
        .split(/[,，、;；]/)
        .map((p) => p.trim())
        .filter(Boolean),
    ),
  );
  if (parts.length < 2) return null;
  if (parts.some((p) => p.length > 16)) return null;
  return parts;
}
