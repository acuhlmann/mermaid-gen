// Base ESLint flat-config for archislop workspaces. Threshold rules from
// Fowler's "Sensors for Coding Agents" (warn-only, with the legacy-monolith
// allowlist providing per-file overrides). See ./guidance.js for the
// agent-facing self-correction guidance attached to each rule by formatter.cjs.

import js from '@eslint/js';
import globals from 'globals';
import tsParser from '@typescript-eslint/parser';
import tsPlugin from '@typescript-eslint/eslint-plugin';
import { legacyOverridesForWorkspace } from './legacy-monoliths.js';

const THRESHOLDS = {
  default: {
    'max-lines': ['warn', { max: 800, skipBlankLines: true, skipComments: true }],
    'max-lines-per-function': [
      'warn',
      { max: 150, skipBlankLines: true, skipComments: true, IIFEs: true }
    ],
    'max-params': ['warn', 5],
    complexity: ['warn', 12]
  },
  shared: {
    'max-lines': ['warn', { max: 400, skipBlankLines: true, skipComments: true }],
    'max-lines-per-function': [
      'warn',
      { max: 80, skipBlankLines: true, skipComments: true, IIFEs: true }
    ],
    'max-params': ['warn', 4],
    complexity: ['warn', 10]
  }
};

// Per ADR-0007 warm-up policy: every new rule starts at 'warn'. Promote
// individual rules to 'error' after a quiet two-week window with no
// unexplained suppressions. We apply this to js.configs.recommended too so
// the sensor rollout doesn't break CI on pre-existing recommended-rule
// violations in legacy files / tests.
function softenToWarn(config) {
  const rules = {};
  for (const [id, value] of Object.entries(config.rules ?? {})) {
    if (value === 'error' || value === 2) rules[id] = 'warn';
    else if (Array.isArray(value) && (value[0] === 'error' || value[0] === 2)) {
      rules[id] = ['warn', ...value.slice(1)];
    } else {
      rules[id] = value;
    }
  }
  return { ...config, rules };
}

// Workspace-specific tunings. `env` selects browser vs node globals;
// `tighten` flips to the stricter packages/shared thresholds.
export function baseConfig({ env = 'node', tighten = false, workspaceDir = '.' } = {}) {
  const rules = tighten ? THRESHOLDS.shared : THRESHOLDS.default;
  const envGlobals = env === 'browser' ? globals.browser : globals.node;

  return [
    { ignores: ['dist', 'build', 'coverage', '**/*.d.ts'] },
    softenToWarn(js.configs.recommended),
    {
      files: ['**/*.{js,jsx,mjs,cjs}'],
      languageOptions: {
        ecmaVersion: 'latest',
        sourceType: 'module',
        globals: { ...envGlobals },
        parserOptions: { ecmaFeatures: { jsx: true } }
      },
      rules: {
        ...rules,
        'no-unused-vars': [
          'warn',
          {
            argsIgnorePattern: '^_',
            varsIgnorePattern: '^_',
            caughtErrorsIgnorePattern: '^_'
          }
        ]
      }
    },
    {
      // TypeScript files: use @typescript-eslint/parser + the plugin's
      // `recommended` (non-type-aware) rule set, softened to warn per the
      // ADR-0007 warm-up policy. These rules fire only on .ts/.tsx, so they
      // reward the ADR-0006 ratchet: every .js→.ts conversion gains this
      // guidance on top of the Factory rules. Type-aware rules
      // (recommended-type-checked: no-floating-promises, no-unsafe-*, …) stay
      // off here — they require `parserOptions.project` and would slow lint on
      // the legacy .js corpus; enable them per-workspace alongside the
      // strict-mode flip (docs/decisions/0006-typescript-migration.md).
      files: ['**/*.{ts,tsx}'],
      languageOptions: {
        parser: tsParser,
        ecmaVersion: 'latest',
        sourceType: 'module',
        globals: { ...envGlobals },
        parserOptions: { ecmaFeatures: { jsx: true } }
      },
      plugins: { '@typescript-eslint': tsPlugin },
      rules: {
        ...rules,
        // typescript-eslint recommended (non-type-aware), all softened to warn.
        ...softenToWarn({ rules: tsPlugin.configs.recommended.rules }).rules,
        // Built-in no-unused-vars triggers false positives on TS type
        // signatures; use the typescript-eslint variant instead. Re-stated
        // after the recommended spread so the `^_` ignore pattern wins.
        'no-unused-vars': 'off',
        '@typescript-eslint/no-unused-vars': [
          'warn',
          {
            argsIgnorePattern: '^_',
            varsIgnorePattern: '^_',
            caughtErrorsIgnorePattern: '^_'
          }
        ]
      }
    },
    {
      files: ['**/*.config.{js,mjs,cjs}', '**/vite.config.*', '**/eslint.config.*'],
      languageOptions: { globals: { ...globals.node, ...globals.browser } },
      rules: {
        'max-lines': 'off',
        'max-lines-per-function': 'off',
        complexity: 'off'
      }
    },
    {
      files: ['test/**/*.{js,jsx,ts,tsx,mjs,cjs}', '**/*.test.{js,jsx,ts,tsx,mjs,cjs}'],
      languageOptions: { globals: { ...globals.node, ...envGlobals } },
      rules: {
        'max-lines': 'off',
        'max-lines-per-function': 'off',
        complexity: 'off',
        'max-params': 'off'
      }
    },
    ...legacyOverridesForWorkspace(workspaceDir),
    // ADR-0007: promoted 2026-09-11 after a two-week quiet period with no
    // eslint-disable additions touching this rule (see improve ledger).
    {
      files: ['**/*.{js,jsx,mjs,cjs,ts,tsx}'],
      rules: {
        'no-useless-escape': 'error'
      }
    },
    // ADR-0007: promoted 2026-09-18 (improve, lint severity promotion). Quiet-period
    // evidence: `git log --since="2 weeks ago" -S'no-extra-boolean-cast' -- '**/*.{js,jsx,ts,tsx}'`
    // returned empty; eslint --quiet with the rule at error across all three workspaces: 0 hits.
    {
      files: ['**/*.{js,jsx,mjs,cjs,ts,tsx}'],
      rules: {
        'no-extra-boolean-cast': 'error'
      }
    },
    // ADR-0007: promoted 2026-09-25 (improve, lint severity promotion). Quiet-period
    // evidence: `git log --since="2 weeks ago" -S'no-debugger' -- '**/*.{js,jsx,ts,tsx}'` returned
    // empty; full `npm run lint` reports zero no-debugger warnings before promotion.
    {
      files: ['**/*.{js,jsx,mjs,cjs,ts,tsx}'],
      rules: {
        'no-debugger': 'error'
      }
    },
    // ADR-0007: promoted 2026-10-02 (improve, lint severity promotion). Quiet-period
    // evidence: `git log --since="2 weeks ago" -S'no-constant-condition' -- '**/*.{js,jsx,ts,tsx}'`
    // returned empty; eslint with the rule at error across web/shared/server: 0 hits.
    {
      files: ['**/*.{js,jsx,mjs,cjs,ts,tsx}'],
      rules: {
        'no-constant-condition': 'error'
      }
    },
    // ADR-0007: promoted 2026-10-09 (improve, lint severity promotion). Quiet-period
    // evidence: `git log --since="2 weeks ago" -S'valid-typeof' -- '**/*.{js,jsx,ts,tsx}'`
    // returned empty; eslint JSON across web/shared/server reported zero valid-typeof warnings.
    {
      files: ['**/*.{js,jsx,mjs,cjs,ts,tsx}'],
      rules: {
        'valid-typeof': 'error'
      }
    },
    // ADR-0007: promoted 2026-10-16 (improve, lint severity promotion). Quiet-period
    // evidence: `git log --since="2 weeks ago" -S'no-unreachable' -- '**/*.{js,jsx,ts,tsx}'`
    // returned empty; eslint JSON across web/shared/server reported zero no-unreachable warnings.
    {
      files: ['**/*.{js,jsx,mjs,cjs,ts,tsx}'],
      rules: {
        'no-unreachable': 'error'
      }
    },
    // ADR-0007: promoted 2026-10-23 (improve, lint severity promotion). Quiet-period
    // evidence: `git log --since="2 weeks ago" -S'no-unsafe-negation' -- '**/*.{js,jsx,ts,tsx}'`
    // returned empty; eslint with the rule at error across web/shared/server: 0 hits.
    {
      files: ['**/*.{js,jsx,mjs,cjs,ts,tsx}'],
      rules: {
        'no-unsafe-negation': 'error'
      }
    },
    // ADR-0007: promoted 2026-10-30 (improve, lint severity promotion). Quiet-period
    // evidence: `git log --since="2 weeks ago" -S'no-dupe-keys' -- '**/*.{js,jsx,ts,tsx}'`
    // returned empty; eslint JSON across web/shared/server reported zero no-dupe-keys warnings.
    {
      files: ['**/*.{js,jsx,mjs,cjs,ts,tsx}'],
      rules: {
        'no-dupe-keys': 'error'
      }
    },
    // ADR-0007: promoted 2026-11-13 (improve, lint severity promotion). Quiet-period
    // evidence: `git log --since="2 weeks ago" -S'no-dupe-class-members' -- '**/*.{js,jsx,ts,tsx}'`
    // returned empty; eslint JSON across web/shared/server reported zero no-dupe-class-members warnings.
    {
      files: ['**/*.{js,jsx,mjs,cjs,ts,tsx}'],
      rules: {
        'no-dupe-class-members': 'error'
      }
    },
    // ADR-0007: promoted 2026-11-20 (improve, lint severity promotion). Quiet-period
    // evidence: `git log --since="2 weeks ago" -S'no-fallthrough' -- '**/*.{js,jsx,ts,tsx}'` returned
    // empty; eslint JSON across web/shared/server reported zero no-fallthrough warnings.
    {
      files: ['**/*.{js,jsx,mjs,cjs,ts,tsx}'],
      rules: {
        'no-fallthrough': 'error'
      }
    },
    // ADR-0007: promoted 2026-11-27 (improve, lint severity promotion). Quiet-period
    // evidence: `git log --since="2 weeks ago" -S'no-redeclare' -- '**/*.{js,jsx,ts,tsx}'`
    // returned empty; eslint JSON across web/shared/server reported zero no-redeclare warnings.
    {
      files: ['**/*.{js,jsx,mjs,cjs,ts,tsx}'],
      rules: {
        'no-redeclare': 'error'
      }
    },
    // ADR-0007: promoted 2026-12-04 (improve, lint severity promotion). Quiet-period
    // evidence: `git log --since="2 weeks ago" -S'no-self-assign' -- '**/*.{js,jsx,ts,tsx}'`
    // returned empty; eslint JSON across web/shared/server reported zero no-self-assign warnings.
    {
      files: ['**/*.{js,jsx,mjs,cjs,ts,tsx}'],
      rules: {
        'no-self-assign': 'error'
      }
    },
    // ADR-0007: promoted 2026-12-11 (improve, lint severity promotion). Quiet-period
    // evidence: `git log --since="2 weeks ago" -S'no-empty' -- '**/*.{js,jsx,ts,tsx}'`
    // returned empty; full-repo lint reported zero no-empty warnings before promotion.
    {
      files: ['**/*.{js,jsx,mjs,cjs,ts,tsx}'],
      rules: {
        'no-empty': 'error'
      }
    },
    // ADR-0007: promoted 2026-12-18 (improve, lint severity promotion). Quiet-period
    // evidence: `git log --since="2 weeks ago" -S'use-isnan' -- '**/*.{js,jsx,ts,tsx}'`
    // returned empty; ESLint programmatic lint across web/shared/server reported zero use-isnan warnings.
    {
      files: ['**/*.{js,jsx,mjs,cjs,ts,tsx}'],
      rules: {
        'use-isnan': 'error'
      }
    },
    // ADR-0007: promoted 2026-12-25 (improve, lint severity promotion). Quiet-period
    // evidence: `git log --since="2 weeks ago" -S'no-obj-calls' -- '**/*.{js,jsx,ts,tsx}'`
    // returned empty; eslint JSON across web/shared/server reported zero no-obj-calls warnings.
    {
      files: ['**/*.{js,jsx,mjs,cjs,ts,tsx}'],
      rules: {
        'no-obj-calls': 'error'
      }
    },
    // ADR-0007: promoted 2027-01-01 (improve, lint severity promotion). Quiet-period
    // evidence: `git log --since="2 weeks ago" -S'no-cond-assign' -- '**/*.{js,jsx,ts,tsx}'`
    // returned empty; ESLint JSON across web/shared/server reported zero no-cond-assign warnings.
    {
      files: ['**/*.{js,jsx,mjs,cjs,ts,tsx}'],
      rules: {
        'no-cond-assign': 'error'
      }
    }
  ];
}

export default baseConfig;
