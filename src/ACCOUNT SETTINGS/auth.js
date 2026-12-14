// PLACEHOLDER auth: accounts live on this device only (salted PBKDF2 password hashes). The Supabase calls
// replace these functions in the backend phase.
const SESSION = 'cataquest.session', ACCOUNTS = 'cataquest.accounts';
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage blocked */ } };
const announce = (s) => document.dispatchEvent(new CustomEvent('cataquest:session', { detail: s }));
const SECURE = { error: 'This needs a secure page (https or localhost).' };

export const getSession = () => read(SESSION, null);
const start = (session) => { save(SESSION, session); announce(session); return { session }; };

async function hash(password, salt) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: new TextEncoder().encode(salt), iterations: 100000, hash: 'SHA-256' }, key, 256);
  return btoa(String.fromCharCode(...new Uint8Array(bits)));
}
const badName = (u, accounts, self) => (!/^[a-z0-9_]{3,20}$/i.test(u) ? 'Username: 3–20 letters, numbers or underscores.'
  : accounts[u.toLowerCase()] && u.toLowerCase() !== self ? 'That username is already taken on this device.' : '');
const badPass = (p) => (p.length < 8 ? 'Password needs at least 8 characters.' : '');

export async function signUp({ username, email, password }) {
  const accounts = read(ACCOUNTS, {});
  const bad = badName(username, accounts) || (/^\S+@\S+\.\S+$/.test(email) ? '' : 'Enter a valid email address.') || badPass(password);
  if (bad) return { error: bad };
  try {
    const salt = crypto.randomUUID();
    accounts[username.toLowerCase()] = { username, email, salt, hash: await hash(password, salt) };
  } catch { return SECURE; }
  save(ACCOUNTS, accounts);
  return start({ username, email });
}

export async function logIn({ username, password }) {
  const a = read(ACCOUNTS, {})[String(username).trim().toLowerCase()];
  try { if (!a || (await hash(password, a.salt)) !== a.hash) return { error: 'Wrong username or password.' }; } catch { return SECURE; }
  return start({ username: a.username, email: a.email });
}

export function logOut() {
  try { localStorage.removeItem(SESSION); } catch { /* storage blocked */ }
  announce(null);
}

export async function changeUsername(next) {
  const s = getSession(), accounts = read(ACCOUNTS, {}), old = s.username.toLowerCase();
  const bad = badName(next, accounts, old);
  if (bad) return { error: bad };
  if (!accounts[old]) return { error: 'This account was made before passwords were saved. Log out and sign up again.' };
  accounts[next.toLowerCase()] = { ...accounts[old], username: next };
  if (next.toLowerCase() !== old) delete accounts[old];
  save(ACCOUNTS, accounts);
  for (const p of ['cataquest.progress.', 'cataquest.pet.']) { // keep this player's points and pet
    const v = localStorage.getItem(p + s.username);
    if (v !== null && p + s.username !== p + next) { localStorage.setItem(p + next, v); localStorage.removeItem(p + s.username); }
  }
  return start({ ...s, username: next });
}

export async function changePassword(current, next) {
  const accounts = read(ACCOUNTS, {}), a = accounts[getSession().username.toLowerCase()];
  if (!a) return { error: 'This account was made before passwords were saved. Log out and sign up again.' };
  const bad = badPass(next);
  if (bad) return { error: bad };
  try {
    if ((await hash(current, a.salt)) !== a.hash) return { error: 'Current password is wrong.' };
    a.salt = crypto.randomUUID();
    a.hash = await hash(next, a.salt);
  } catch { return SECURE; }
  save(ACCOUNTS, accounts);
  return {};
}
