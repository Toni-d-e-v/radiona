// @ts-check
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import globals from 'globals';
import reactPlugin from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import nextPlugin from '@next/eslint-plugin-next';

export default tseslint.config(
  {
    // Global ignores — build artifacts and generated files are never linted.
    ignores: [
      '**/node_modules/**',
      '**/.next/**',
      '**/.next-release/**',
      '**/dist/**',
      '**/build/**',
      '**/out/**',
      '**/coverage/**',
      '**/*.tsbuildinfo',
      '**/next-env.d.ts',
      '**/migrations/**',
    ],
  },

  js.configs.recommended,
  ...tseslint.configs.recommended,

  {
    // Shared TypeScript rules across every package. `no-explicit-any` is an
    // error here to honor the CLAUDE.md "no any, no unchecked casts" rule.
    files: ['**/*.{ts,tsx,mts,cts}'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: { ...globals.node },
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/consistent-type-imports': 'warn',
    },
  },

  {
    // Next.js apps: React + browser globals + Next core-web-vitals rules.
    files: ['apps/web/**/*.{ts,tsx}', 'apps/site/**/*.{ts,tsx}'],
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    plugins: {
      react: reactPlugin,
      'react-hooks': reactHooks,
      '@next/next': nextPlugin,
    },
    settings: { react: { version: 'detect' } },
    rules: {
      ...reactPlugin.configs.recommended.rules,
      ...reactHooks.configs.recommended.rules,
      ...nextPlugin.configs.recommended.rules,
      ...nextPlugin.configs['core-web-vitals'].rules,
      // The App Router does not require React in scope for JSX.
      'react/react-in-jsx-scope': 'off',
      'react/prop-types': 'off',
      // App Router has no `pages/` directory; this rule targets the Pages Router.
      '@next/next/no-html-link-for-pages': 'off',
    },
  },

  {
    // Config files run in Node and may use CommonJS-ish globals.
    files: ['**/*.config.{js,mjs,cjs,ts}', '**/*.cjs'],
    languageOptions: { globals: { ...globals.node } },
  },
);
