import javascript from '@eslint/js';
import globals from 'globals';
import typescript from 'typescript-eslint';
import { readdirSync, readFileSync } from 'node:fs';

/** Declare the top-level functions shared between the organiser app scripts. */
function organiserFunctionGlobals() {
  const directory = new URL('./web/js/', import.meta.url);
  const functionNames = readdirSync(directory)
    .filter((fileName) => /^app(-[a-z-]+)?\.js$/.test(fileName))
    .flatMap((fileName) =>
      [
        ...readFileSync(new URL(fileName, directory), 'utf8').matchAll(
          /^(?:async )?function (\w+)\(/gm,
        ),
      ].map((match) => match[1]),
    );
  return Object.fromEntries(
    functionNames.map((functionName) => [functionName, 'readonly']),
  );
}

/** Reject shortened local bindings while preserving third-party property names. */
const descriptiveBindings = {
  meta: {
    type: 'suggestion',
    schema: [],
    messages: {
      abbreviated:
        'Use full words for "{{name}}" (for example, identifier, transaction or configuration).',
    },
  },
  create(context) {
    return {
      'Program:exit'() {
        for (const scope of context.sourceCode.scopeManager.scopes) {
          for (const variable of scope.variables) {
            if (!variable.defs.length) {
              continue;
            }
            const name = variable.name;
            if (
              /^[a-z]$/.test(name) ||
              /^(?:id|ids|url|urls|uuid|sql|tx|sp|params|config|html|json|ui|vm|args|opts|num|idx|len|temp|tmp)$/.test(
                name,
              ) ||
              /(?:Id|Ids|Url|Urls)$/.test(name)
            ) {
              context.report({
                node: variable.identifiers[0] || variable.defs[0].node,
                messageId: 'abbreviated',
                data: { name },
              });
            }
          }
        }
      },
    };
  },
};

/** Require a short purpose comment on named functions, rather than every callback. */
const documentedFunctions = {
  meta: {
    type: 'suggestion',
    schema: [],
    messages: {
      missing: 'Add a brief purpose comment to this named function.',
    },
  },
  create(context) {
    function check(node) {
      const parent = node.parent;
      let declaration = node;
      if (parent?.type === 'ExportNamedDeclaration') {
        declaration = parent;
      } else if (
        parent?.type === 'Property' ||
        parent?.type === 'MethodDefinition'
      ) {
        declaration = parent;
      } else if (parent?.type === 'VariableDeclarator') {
        declaration = parent.parent;
      } else if (node.type !== 'FunctionDeclaration') {
        return;
      }
      if (!context.sourceCode.getCommentsBefore(declaration).length) {
        context.report({ node: declaration, messageId: 'missing' });
      }
    }
    return {
      FunctionDeclaration: check,
      FunctionExpression: check,
      ArrowFunctionExpression: check,
    };
  },
};

export default [
  {
    ignores: [
      'node_modules/**',
      'supabase/.temp/**',
      'supabase/.branches/**',
      '**/.env*',
      'backups/**',
      'exports/**',
    ],
  },
  javascript.configs.recommended,
  {
    files: ['**/*.{js,mjs,ts}'],
    plugins: {
      project: {
        rules: {
          'descriptive-bindings': descriptiveBindings,
          'documented-functions': documentedFunctions,
        },
      },
    },
    languageOptions: {
      ecmaVersion: 'latest',
      globals: {
        ...globals.es2024,
        ...globals.node,
        ...globals.browser,
        Deno: 'readonly',
      },
    },
    rules: {
      curly: ['error', 'all'],
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'prefer-const': 'error',
      'no-var': 'error',
      'no-redeclare': ['error', { builtinGlobals: false }],
      'no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^unused',
          varsIgnorePattern: '^unused',
          caughtErrors: 'none',
        },
      ],
      'project/descriptive-bindings': 'error',
    },
  },
  {
    files: ['web/js/*.js'],
    languageOptions: {
      sourceType: 'script',
      globals: {
        ApplicationInterface: 'readonly',
        ApplicationState: 'readonly',
        EventView: 'readonly',
        EventDrafts: 'readonly',
        ParticipantTransport: 'readonly',
        ParticipantView: 'readonly',
        ParticipantApp: 'readonly',
        PageLocation: 'readonly',
        FormBehaviour: 'readonly',
        SpreadsheetWriter: 'readonly',
        ...organiserFunctionGlobals(),
        Authentication: 'readonly',
        Session: 'readonly',
      },
    },
    rules: {
      'no-unused-vars': [
        'error',
        { vars: 'local', argsIgnorePattern: '^unused' },
      ],
      'project/documented-functions': 'error',
    },
  },
  {
    files: ['supabase/functions/**/*.js'],
    rules: {
      'project/documented-functions': 'error',
      // Services report errors through their public message without a cause chain.
      'preserve-caught-error': 'off',
    },
  },
  {
    files: ['**/*.ts'],
    languageOptions: { parser: typescript.parser },
    rules: { 'project/documented-functions': 'error' },
  },
];
