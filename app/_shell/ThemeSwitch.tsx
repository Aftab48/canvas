import { themes, type Theme } from './theme'

/**
 * A plain select. The script in theme.ts finds it by its class, sets its value and listens to it.
 * autoComplete is off because a browser would otherwise put back an old choice on Back, over the stored one.
 */
export function ThemeSwitch({ labels }: { labels: Record<Theme | 'label', string> }) {
  return (
    <label className="theme-switch needs-js">
      <span className="theme-switch-label">{labels.label}</span>
      <select autoComplete="off">
        {themes.map((name) => (
          <option key={name} value={name}>
            {labels[name]}
          </option>
        ))}
      </select>
    </label>
  )
}
