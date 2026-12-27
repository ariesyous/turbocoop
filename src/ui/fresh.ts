/** A page left open never gets an update by itself, and people play for hours. So look now and then whether there is a newer one. */
const OWN = import.meta.url.split(/[?#]/)[0].split('/').pop()!, EVERY = 5 * 60e3;

/** Whether this page names another main script than the one that is running. Anything that is not the game's page says nothing. */
export const newer = (html: string, own: string) => { const all = html.match(/assets\/index-[\w-]+\.js/g); return !!all && !all.some((q) => q.endsWith(`/${own}`)); };

export const version = __BUILD__.slice(0, 7);

/** Calls back once, when a newer version is out. */
export function watch(found: () => void) {
  if (__BUILD__ === 'local') return;
  let done = false, last = -EVERY;
  const look = async () => {
    if (done || document.hidden || performance.now() - last < 30e3) return; last = performance.now();
    // No line, or the site is busy: ask again later, and do not bother anybody with it.
    try { const r = await fetch(location.pathname + location.search, { cache: 'no-store' }); if (r.ok && newer(await r.text(), OWN) && !done) { done = true; found(); } } catch { /* later */ }
  };
  void look(); setInterval(look, EVERY); addEventListener('visibilitychange', look); addEventListener('focus', look);
}
