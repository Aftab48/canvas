'use client'

import { useSyncExternalStore } from 'react'
import { THEME_KEY, themes, type Theme } from './theme'

// The data-theme attribute on <html> is the one source of truth. The script in the document head
// sets it before first paint, so the switch only has to read it and keep up with it.
const current = (): Theme => themes.find((theme) => theme === document.documentElement.dataset.theme) ?? 'system'

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributeFilter: ['data-theme'] })
  return () => observer.disconnect()
}

function choose(theme: string) {
  const root = document.documentElement
  if (theme === 'system') delete root.dataset.theme
  else root.dataset.theme = theme
  try {
    if (theme === 'system') localStorage.removeItem(THEME_KEY)
    else localStorage.setItem(THEME_KEY, theme)
  } catch {
    // Storage is blocked. The choice still holds until the reader leaves the page.
  }
}

/** Labels come in as props so that the strings file stays out of the shell's JavaScript. */
export function ThemeSwitch({ labels }: { labels: Record<Theme | 'label', string> }) {
  const theme = useSyncExternalStore(subscribe, current, () => 'system' as const)
  return (
    <label className="theme-switch needs-js">
      <span className="theme-switch-label">{labels.label}</span>
      <select value={theme} onChange={(event) => choose(event.target.value)}>
        {themes.map((name) => (
          <option key={name} value={name}>
            {labels[name]}
          </option>
        ))}
      </select>
    </label>
  )
}
