import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import checkFile from 'eslint-plugin-check-file';
import eslintConfigPrettier from 'eslint-config-prettier/flat';
import tseslint from 'typescript-eslint';
import { defineConfig, globalIgnores } from 'eslint/config';

const configDir = path.dirname(fileURLToPath(import.meta.url));
const featureRoot = path.join(configDir, 'src', 'features');
const featureNames = fs
  .readdirSync(featureRoot, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

const commonRestrictedImportPatterns = [
  {
    group: ['..', '../**'],
    message: '禁止使用跨目录相对路径导入（../），请统一使用 @/ 路径别名（同目录允许 ./）。',
  },
];

const featureBoundaryConfigs = featureNames.map((featureName) => ({
  files: [`src/features/${featureName}/**/*.{ts,tsx}`],
  rules: {
    'no-restricted-imports': [
      'error',
      {
        patterns: [
          ...commonRestrictedImportPatterns,
          {
            group: ['@/features/*', `!@/features/${featureName}`, `!@/features/${featureName}/*`],
            message: '禁止跨 feature 直接依赖，请下沉到共享层或在 app 层组合。',
          },
          {
            group: ['@/app', '@/app/*'],
            message: 'feature 不应依赖 app，请把路由和页面拼装留在 app 层。',
          },
          {
            group: ['date-fns', 'date-fns/*'],
            message: '业务模块请统一使用 @/lib/dayjs，禁止直接引入 date-fns。',
          },
        ],
      },
    ],
  },
}));

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: commonRestrictedImportPatterns,
        },
      ],
    },
  },
  {
    files: [
      'src/api/**/*.{ts,tsx}',
      'src/components/**/*.{ts,tsx}',
      'src/hooks/**/*.{ts,tsx}',
      'src/lib/**/*.{ts,tsx}',
      'src/types/**/*.{ts,tsx}',
      'src/stores/**/*.{ts,tsx}',
      'src/test/**/*.{ts,tsx}',
      'src/config/**/*.{ts,tsx}',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            ...commonRestrictedImportPatterns,
            {
              group: ['@/features', '@/features/*'],
              message: '共享层不应依赖 feature。',
            },
            {
              group: ['@/app', '@/app/*'],
              message: '共享层不应依赖 app。',
            },
          ],
        },
      ],
    },
  },
  ...featureBoundaryConfigs,
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: {
      'check-file': checkFile,
    },
    rules: {
      'check-file/filename-naming-convention': [
        'error',
        { '**/*.{ts,tsx}': 'KEBAB_CASE' },
        { ignoreMiddleExtensions: true },
      ],
      'check-file/folder-naming-convention': ['error', { 'src/**/!(__tests__)': 'KEBAB_CASE' }],
    },
  },
  eslintConfigPrettier,
]);
