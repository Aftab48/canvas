export const THEME_KEY = 'canvas-theme'
export const themes = ['system', 'paper', 'blueprint'] as const
export type Theme = (typeof themes)[number]

/** Runs in <head> before first paint, so a stored theme never flashes. Nothing stored means the system decides. */
export const themeScript = `try{var t=localStorage.getItem('${THEME_KEY}');if(t==='paper'||t==='blueprint')document.documentElement.dataset.theme=t}catch(e){}`
