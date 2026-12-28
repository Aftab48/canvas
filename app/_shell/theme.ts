export const THEME_KEY = 'canvas-theme'
export const themes = ['system', 'paper', 'blueprint'] as const
export type Theme = (typeof themes)[number]

/**
 * The whole theme switch. It is inline in <head> and uses no React, so it works from the first paint and on a page
 * whose other scripts never arrive. Nothing stored means the system decides.
 *
 * - `read` applies the stored theme. It runs again when Back or Forward brings a page out of the browser's memory,
 *   and when another tab changes the theme, because both leave a page showing the old one.
 * - `show` makes the select agree. The select does not exist yet when this first runs, so an observer waits for it.
 *   Observers report before the browser draws, so the reader never sees "System" on a page in a stored theme.
 * - Storage can be blocked. A choice then holds until the reader leaves the page.
 * - islands/turn.ts brings the page up in its new theme as one sheet. Without it, or before it, the theme changes at once.
 */
export const themeScript = `(function () {
  var theme = document.documentElement.dataset
  function show() {
    var select = document.querySelector('.theme-switch select')
    if (select) select.value = theme.theme || 'system'
    return select && select.value
  }
  function read() {
    try {
      var stored = localStorage.getItem('${THEME_KEY}')
      if (stored === 'paper' || stored === 'blueprint') theme.theme = stored
      else delete theme.theme
    } catch (e) {}
    show()
  }
  read()
  new MutationObserver(function (_, observer) {
    if (show()) observer.disconnect()
  }).observe(document, { childList: true, subtree: true })
  addEventListener('pageshow', read)
  addEventListener('storage', read)
  addEventListener('change', function (event) {
    if (!event.target.matches('.theme-switch select')) return
    var choice = event.target.value
    ;(window.turnPage || function (change) { change() })(function () {
      if (choice === 'system') delete theme.theme
      else theme.theme = choice
    })
    try {
      if (choice === 'system') localStorage.removeItem('${THEME_KEY}')
      else localStorage.setItem('${THEME_KEY}', choice)
    } catch (e) {}
  })
})()`
