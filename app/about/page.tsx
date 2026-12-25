import { site } from '@/strings/en'
import { Note } from '../_shell/EssayPage'
import { pageMetadata } from '../_shell/metadata'
import Body from './body.mdx'

export const metadata = pageMetadata({ path: '/about', ...site.aboutPage })

export default function AboutPage() {
  return (
    <main className="essay">
      <h1>{site.aboutPage.title}</h1>
      <div className="essay-body">
        <Body components={{ Note }} />
      </div>
      <nav className="essay-nav" aria-label={site.essayNav}>
        <p>
          <a href="/">{site.backToContents}</a>
        </p>
      </nav>
    </main>
  )
}
