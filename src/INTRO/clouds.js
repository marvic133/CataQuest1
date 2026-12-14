// Clash-of-Clans-style transition: cloud banks roll in from both sides until the screen is covered,
// the app mounts behind them, then they roll away. GPU-only (transform/opacity).
const ROWS = 9, COLS = 4, FAR = 260;

export async function cloudTransition(root, swap) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return swap();
  const wipe = Object.assign(document.createElement('div'), { className: 'wipe' });
  const fill = Object.assign(document.createElement('div'), { className: 'wipe-fill' }); // closes any gaps
  wipe.append(fill);
  const puffs = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const size = 48 + Math.random() * 18;
    const p = Object.assign(document.createElement('i'), { className: 'puff' });
    p.style.cssText = `width:${size}%;left:${(c / (COLS - 1)) * 100 - size / 2 + (Math.random() - .5) * 8}%;top:${(r / (ROWS - 1)) * 100 - 9}%`;
    p.side = c < COLS / 2 ? -1 : 1;
    puffs.push(p);
  }
  wipe.append(...puffs);
  root.append(wipe);

  const move = (p, to, from) => p.animate([{ transform: `translateX(${from * p.side}%)` }, { transform: `translateX(${to * p.side}%)` }],
    { duration: 700, delay: Math.random() * 300, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'both' });
  const fade = (a, b) => fill.animate([{ opacity: a }, { opacity: b }], { duration: 150, fill: 'forwards' }).finished;

  await Promise.all(puffs.map((p) => move(p, 0, FAR).finished));
  await fade(0, 1);
  swap();
  await new Promise((r) => setTimeout(r, 300)); // let the app paint while covered
  await fade(1, 0);
  await Promise.all(puffs.map((p) => move(p, FAR, 0).finished));
  wipe.remove();
}
