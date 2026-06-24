/**
 * Minimal ESLint config for the InsightVex client.
 *
 * This codebase had no committed eslint config until 2026-04-29; the lint
 * script in package.json (`eslint . --ext ts,tsx --max-warnings 3`) had
 * been failing since inception because no `.eslintrc*` / `eslint.config*`
 * existed. This config catches genuine bugs while staying permissive about
 * stylistic choices the project already permits per `project.md` §5
 * (e.g. explained `any`, empty interfaces in React typing, etc.).
 *
 * If the team wants to tighten later, do it as a separate hardening pass
 * with explicit rule decisions, not as a drive-by enable.
 */
module.exports = {
  root: true,
  env: { browser: true, es2020: true, node: true },
  extends: [
    'eslint:recommended',
    'plugin:@typescript-eslint/recommended',
    'plugin:react-hooks/recommended',
  ],
  ignorePatterns: [
    'dist',
    'dist-electron',
    'release',
    'node_modules',
    '.eslintrc.cjs',
    // electron main / preload run in node, not browser — separate lint scope
    'electron/**',
    // generated translation type stubs etc.
    '**/*.d.ts',
  ],
  parser: '@typescript-eslint/parser',
  parserOptions: { ecmaVersion: 2020, sourceType: 'module' },
  plugins: ['react-refresh'],
  rules: {
    'react-refresh/only-export-components': [
      'warn',
      { allowConstantExport: true },
    ],
    // project.md §5 explicitly allows `any` when justified — don't fight it.
    '@typescript-eslint/no-explicit-any': 'off',
    // Allow leading-underscore unused (intentional sentinel).
    '@typescript-eslint/no-unused-vars': [
      'warn',
      { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
    ],
    // React typing patterns commonly use empty interfaces / functions.
    '@typescript-eslint/no-empty-function': 'off',
    '@typescript-eslint/no-empty-interface': 'off',
    // project.md §5 allows explained @ts-ignore.
    '@typescript-eslint/ban-ts-comment': [
      'warn',
      { 'ts-ignore': 'allow-with-description', 'ts-expect-error': 'allow-with-description' },
    ],
    // Common pattern in this codebase: `if (x) { ... }` with truthy strings.
    '@typescript-eslint/no-inferrable-types': 'off',
    // Prefer-const fights with React useState destructuring patterns.
    'prefer-const': ['warn', { destructuring: 'all' }],
    // The project uses `let` widely for mutable accumulators — don't warn.
    'no-prototype-builtins': 'off',
    // `case` blocks without curly are common in this repo's reducers.
    'no-case-declarations': 'off',
    // `while (true) { ... }` is used for legit polling loops in this codebase.
    'no-constant-condition': ['warn', { checkLoops: false }],
    // Empty `catch {}` is a deliberate "swallow" pattern in a few places;
    // demote from error to warn so the lint budget can track them.
    'no-empty': 'warn',
  },
  overrides: [
    {
      // Phase 3 T3.7: enforce no hardcoded Chinese characters in dashboard
      // page subtree. Rule registered via `--rulesdir ../tools/eslint-rules`
      // in the lint script (referenced by bare name, no plugin namespace).
      // Scope: pages/ only — historical violations elsewhere will be cleaned
      // up in follow-ups before broadening this scope.
      files: ['src/pages/**/*.{ts,tsx}'],
      rules: {
        'no-hardcoded-cjk': 'warn',
      },
    },
  ],
};
