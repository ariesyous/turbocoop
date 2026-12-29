/** When the game cannot even start, this says so. It has to be imported first, and to lean on as little as possible: whatever else broke is not there to help. */
import { version } from './fresh';

/** Whether this browser can draw in 3D, why not, and with what. */
function graphics(): { ok: boolean; note: string } {
  const c = document.createElement('canvas'); let why = ''; c.addEventListener('webglcontextcreationerror', (e) => { why = (e as WebGLContextEvent).statusMessage; });
  const gl = c.getContext('webgl2') ?? c.getContext('webgl'); if (!gl) return { ok: false, note: why };
  const i = gl.getExtension('WEBGL_debug_renderer_info'); return { ok: true, note: String(i ? gl.getParameter(i.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)) };
}

const NONE = `<p>This game is drawn in 3D, and this browser has no 3D graphics (WebGL) to draw it with. What can help:</p>
  <ul><li><b>Another browser.</b> Firefox often manages where Chrome does not.</li><li><b>Graphics acceleration.</b> In Chrome it is in Settings, under System. Restart the browser after turning it on.</li><li><b>On a virtual machine,</b> turn on 3D acceleration in the machine’s own settings.</li></ul>`;
const OTHER = '<p>Something went wrong before the game could start. Trying again often helps. If it does not, a picture of this page tells what happened.</p>';

let box: HTMLElement | null = null, over = false;
function show(why: string, g: ReturnType<typeof graphics>) {
  if (box || over) return;
  box = document.createElement('div'); box.className = 'screen trouble';
  box.innerHTML = `<div class="sheet panel narrow"><h2>The hearth will not light</h2>${g.ok ? OTHER : NONE}<button class="btn">Try again</button><p class="fine"></p></div>`;
  // The reason comes from the browser, so it goes in as text and never as part of the page.
  box.querySelector('.fine')!.textContent = [why, g.note, navigator.userAgent, `Version ${version}`].filter(Boolean).join(' · ');
  box.querySelector('button')!.addEventListener('click', () => location.reload()); document.body.append(box);
}
/** Not every error keeps the game from starting, so unless there is no hope, give the title a moment to come up anyway. */
function hear(e: unknown) {
  const why = e instanceof Error ? e.message : String(e), g = graphics(); if (g.ok) setTimeout(() => show(why, g), 3000); else show(why, g);
}
const failed = (e: ErrorEvent) => { if (e.error) hear(e.error); }, refused = (e: PromiseRejectionEvent) => hear(e.reason);
addEventListener('error', failed); addEventListener('unhandledrejection', refused);

/** The title is up: from here on the game speaks for itself. */
export function started() { over = true; box?.remove(); removeEventListener('error', failed); removeEventListener('unhandledrejection', refused); }
