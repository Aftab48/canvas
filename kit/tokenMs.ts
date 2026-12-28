const known = new Map<string, string>()

/**
 * What a token from styles/tokens.css says now. It is asked for once and remembered, because asking makes the browser work
 * out the style of whatever has just changed, and a tap that brings twenty strokes would ask twenty times. Only the wish
 * for less motion changes a token while the page is open.
 */
export function tokenOf(name: `--${string}`) {
  const key = `${name} ${matchMedia('(prefers-reduced-motion: reduce)').matches}`
  const value = known.get(key) ?? getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  // Nothing, as long as the stylesheet is on its way.
  if (value) known.set(key, value)
  return value
}

/** A duration from styles/tokens.css, in milliseconds. The motion tokens, --t-quick and so on, are 0 with reduced motion. */
export function tokenMs(name: `--${string}`) {
  const value = tokenOf(name)
  return parseFloat(value) * (value.endsWith('ms') ? 1 : 1000)
}
