/** A duration from styles/tokens.css, in milliseconds. The motion tokens, --t-quick and so on, are 0 with reduced motion. */
export function tokenMs(name: `--${string}`) {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name)
  return parseFloat(value) * (value.trim().endsWith('ms') ? 1 : 1000)
}
