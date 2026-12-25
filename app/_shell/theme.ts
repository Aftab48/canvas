export const THEME_KEY = 'canvas-theme'
export const themes = ['system', 'paper', 'blueprint'] as const
export type Theme = (typeof themes)[number]

/**
 * Runs in <head> before first paint, so a stored theme never flashes. Nothing stored means the system decides.
 * It runs again when Back or Forward brings a page out of the browser's memory, and when another tab changes the
 * theme, because both leave a page showing the old one.
 */
export const themeScript = `(function(){function f(){try{var t=localStorage.getItem('${THEME_KEY}'),d=document.documentElement.dataset;if(t==='paper'||t==='blueprint')d.theme=t;else delete d.theme}catch(e){}}f();addEventListener('pageshow',f);addEventListener('storage',f)})()`
