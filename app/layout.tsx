import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { preload } from 'react-dom'
import { site } from '@/strings/en'
import '@/styles/tokens.css'
import '@/styles/fonts.css'
import '@/styles/base.css'
import '@/styles/pages.css'
import '@/styles/figure.css'
import '@/styles/motion.css'
import { ORIGIN } from './_shell/metadata'
import { themeScript } from './_shell/theme'
import { ThemeSwitch } from './_shell/ThemeSwitch'

// The prose and the titles. These resolve to the same hashed files that styles/fonts.css points at.
const firstFonts = [
  new URL('../styles/fonts/literata-400.woff2', import.meta.url),
  new URL('../styles/fonts/barlow-condensed-600.woff2', import.meta.url),
]

export const metadata: Metadata = {
  metadataBase: new URL(ORIGIN),
  title: site.title,
  description: site.description,
}

export default function RootLayout({ children }: { children: ReactNode }) {
  for (const { pathname } of firstFonts) preload(pathname, { as: 'font', type: 'font/woff2', crossOrigin: '' })
  return (
    // The script below may add data-theme before React starts, which React would otherwise report.
    <html lang="en-GB" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <noscript>
          <style>{'.needs-js{display:none!important}'}</style>
        </noscript>
      </head>
      <body>
        <header className="site-header">
          <a className="site-name" href="/">
            {site.name}
          </a>
          <a href="/about">{site.about}</a>
          <ThemeSwitch labels={site.theme} />
        </header>
        {children}
      </body>
    </html>
  )
}
