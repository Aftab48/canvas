import type { Metadata } from 'next'
import { site } from '@/strings/en'

export const metadata: Metadata = { title: site.pageTitle(site.notFound.title) }

export default function NotFound() {
  return (
    <main className="not-found">
      <h1>{site.notFound.title}</h1>
      <p>{site.notFound.body}</p>
      <p>
        <a href="/">{site.backToContents}</a>
      </p>
    </main>
  )
}
