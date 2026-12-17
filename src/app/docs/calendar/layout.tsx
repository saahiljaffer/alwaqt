import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Calendar',
  description:
    'On this page, we’ll dive into the different calendar endpoints you can use to retrieve dates programmatically.',
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
