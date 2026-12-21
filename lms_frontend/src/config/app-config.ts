export type LoginTheme = 'classic' | '2027';

const resolveLoginTheme = (value: string | undefined): LoginTheme =>
  value === 'classic' ? 'classic' : '2027';

/**
 * 全局配置
 */
export const config = {
  apiUrl: import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api',
  docEmbedUrlMap: (import.meta.env.VITE_DOC_EMBED_URL_MAP || '').trim(),
  loginTheme: resolveLoginTheme(import.meta.env.VITE_LOGIN_THEME),
  appName: 'LMS学习平台',
  appTagline: 'Academic Excellence',
  isDev: import.meta.env.DEV,
} as const;
