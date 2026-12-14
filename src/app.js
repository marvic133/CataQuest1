// Entry point. Runs the app after the splash's Start button fires `cataquest:start`.
import { getSession } from './ACCOUNT SETTINGS/auth.js';
import { openSignupSheet } from './SIGN UP/signup-sheet.js';
import { mountShell } from './shell.js';
import { cloudTransition } from './INTRO/clouds.js';
import { applyTheme, getTheme } from './THEME/theme.js';

// No bundler: load the stylesheets ourselves, next to this file.
for (const name of ['./THEME/theme.css', './app.css']) {
  document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL(name, import.meta.url).href }));
}

applyTheme(getTheme());
// Installable + works offline (network first, so your edits always show).
document.head.append(Object.assign(document.createElement('link'), { rel: 'manifest', href: new URL('../manifest.webmanifest', import.meta.url).href }));
navigator.serviceWorker?.register(new URL('../sw.js', import.meta.url).href).catch(() => { /* needs https or localhost */ });

const root = Object.assign(document.createElement('div'), { className: 'phone' });
document.body.append(root);

let started = false;
const startApp = async () => {
  if (started) return;
  started = true;
  try {
    const session = getSession();
    await cloudTransition(root, () => mountShell(root));
    if (!session) openSignupSheet(root, { onDone: () => {} });
  } catch (e) {
    console.error('CataQuest start failed:', e);
    root.textContent = 'Failed to start: ' + (e?.message || e);
    alert('Failed to start: ' + (e?.message || e));
  }
};
document.addEventListener('cataquest:start', startApp);
// Safety net: if the splash never fires the event (cached/old script), start anyway.
setTimeout(() => { if (!started) startApp(); }, 8000);
