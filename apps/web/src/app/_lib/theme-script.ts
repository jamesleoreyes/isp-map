/** Where a visitor's choice of scheme is kept, in their own browser only. */
export const THEME_KEY = "theme";

/**
 * Runs in the document's head before anything is painted. It sets <html>'s
 * data-theme to the scheme the visitor chose, or else the system's, so the
 * first paint is already in the right colors. use-theme.ts keeps it current.
 */
export const THEME_SCRIPT = `(function(){var c=null;try{c=localStorage.getItem("${THEME_KEY}")}catch(e){}var d=c==="dark"||(c!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.dataset.theme=d?"dark":"light"})()`;
