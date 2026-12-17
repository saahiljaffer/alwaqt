import { createRootRoute, HeadContent, Scripts } from '@tanstack/react-router'
import '@/styles/tailwind.css'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'alwaqt' },
    ],
  }),
  shellComponent: ({ children }) => (
    <html lang="en" className="h-full">
      <head>
        <HeadContent />
      </head>
      <body className="flex min-h-full bg-white antialiased dark:bg-zinc-900">
        {children}
        <Scripts />
      </body>
    </html>
  ),
})
