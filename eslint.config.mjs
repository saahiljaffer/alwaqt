import react from 'eslint-plugin-react'
import hooks from 'eslint-plugin-react-hooks'
import a11y from 'eslint-plugin-jsx-a11y'
import imports from 'eslint-plugin-import'
import ts from 'typescript-eslint'

export default [
  { ignores: ['src/start/routeTree.gen.ts'] },
  {
    files: ['**/*.{ts,tsx,js,mjs}'],
    languageOptions: { parser: ts.parser },
    plugins: { react, 'react-hooks': hooks, 'jsx-a11y': a11y, import: imports },
    settings: { react: { version: 'detect' } },
    rules: {
      ...react.configs.flat.recommended.rules,
      ...react.configs.flat['jsx-runtime'].rules,
      ...hooks.configs.flat.recommended.rules,
      'react/prop-types': 'off',
      'import/no-anonymous-default-export': 'warn',
      'jsx-a11y/alt-text': 'warn',
      'jsx-a11y/aria-props': 'warn',
      'jsx-a11y/aria-proptypes': 'warn',
      'jsx-a11y/aria-unsupported-elements': 'warn',
      'jsx-a11y/role-has-required-aria-props': 'warn',
      'jsx-a11y/role-supports-aria-props': 'warn',
    },
  },
  {
    files: [
      'src/app/Calendar.tsx',
      'src/components/NewEvent.tsx',
      'src/lib/use-local-state.ts',
    ],
    rules: { 'react-hooks/set-state-in-effect': 'warn' },
  },
]
