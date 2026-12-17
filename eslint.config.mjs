import nextVitals from 'eslint-config-next/core-web-vitals'

export default [
  ...nextVitals,
  {
    files: [
      'src/app/page.tsx',
      'src/components/{NewEvent,Search,ThemeToggle}.tsx',
      'src/lib/use-local-state.ts',
    ],
    // Surface new React Compiler diagnostics while migrating existing components.
    rules: {
      'react-hooks/set-state-in-effect': 'warn',
    },
  },
]
