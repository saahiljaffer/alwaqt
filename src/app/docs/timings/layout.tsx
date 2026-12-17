import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Timings',
  description:
    'On this page, we’ll dive into the different timings endpoints you can use to retrieve prayer timings programmatically.',
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
