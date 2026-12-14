import { signUp, logIn } from '../ACCOUNT SETTINGS/auth.js';

const INTRO = `
  <h2 id="cq-su-title">Join the Quest</h2>
  <p>Sign up to earn points, grow your pet and climb the Top 100.</p>
  <button class="btn" data-act="form" type="button">Sign Up</button>
  <button class="link-btn" data-act="guest" type="button">Play as Guest</button>
  <button class="link-btn" data-act="login" type="button">I already have an account</button>`;

const FORM = `
  <h2 id="cq-su-title">Create account</h2>
  <form class="sheet" style="all:unset;display:grid;gap:12px" novalidate>
    <label class="field">Username<input name="username" autocomplete="username" maxlength="20" required></label>
    <label class="field">Email<input name="email" type="email" autocomplete="email" required></label>
    <label class="field">Password<input name="password" type="password" autocomplete="new-password" minlength="8" required></label>
    <p class="err" role="alert" aria-live="polite"></p>
    <button class="btn" type="submit">Create account</button>
  </form>
  <button class="btn" type="button" aria-disabled="true" data-act="google">Continue with Google</button>
  <p class="note">Demo mode: accounts are saved on this device only. Google sign-in turns on when the backend is connected.</p>
  <button class="link-btn" data-act="back" type="button">Back</button>`;

const LOGIN = `
  <h2 id="cq-su-title">Log in</h2>
  <form class="stack" data-f="login" novalidate>
    <label class="field">Username<input name="username" autocomplete="username" required></label>
    <label class="field">Password<input name="password" type="password" autocomplete="current-password" required></label>
    <p class="err" role="alert" aria-live="polite"></p>
    <button class="btn" type="submit">Log in</button>
  </form>
  <p class="note">Demo mode: accounts only exist on this device.</p>
  <button class="link-btn" data-act="back" type="button">Back</button>`;

/** Opens the sign-up bottom sheet. onDone(session) gets null for a guest. */
export function openSignupSheet(root, { onDone }) {
  const scrim = Object.assign(document.createElement('div'), { className: 'scrim' });
  const sheet = Object.assign(document.createElement('section'), { className: 'sheet' });
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-modal', 'true');
  sheet.setAttribute('aria-labelledby', 'cq-su-title');
  scrim.append(sheet);
  root.append(scrim);

  const close = (session) => {
    scrim.classList.add('out');
    setTimeout(() => { scrim.remove(); onDone(session); }, 200);
  };
  const show = (html) => { sheet.innerHTML = html; sheet.querySelector('input,button')?.focus(); };

  sheet.addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'form') show(FORM);
    else if (act === 'login') show(LOGIN);
    else if (act === 'back') show(INTRO);
    else if (act === 'guest') close(null);
  });

  sheet.addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    const res = await (e.target.dataset.f === 'login' ? logIn(data) : signUp(data));
    if (res.error) sheet.querySelector('.err').textContent = res.error;
    else close(res.session);
  });

  show(INTRO);
}
