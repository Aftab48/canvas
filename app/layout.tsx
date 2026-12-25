import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { site } from '@/strings/en'
import '@/styles/tokens.css'
import '@/styles/base.css'
import { themeScript } from './_shell/theme'
import { ThemeSwitch } from './_shell/ThemeSwitch'

export const metadata: Metadata = {
  metadataBase: new URL('https://canvas.aftabalam.tech'),
  title: site.name,
  description: site.description,
}

export default function RootLayout({ children }: { children: ReactNode }) {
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
          <ThemeSwitch labels={site.theme} />
        </header>
        {children}
      </body>
    </html>
  )
}
