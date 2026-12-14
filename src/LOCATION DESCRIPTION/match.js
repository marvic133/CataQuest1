import { MATCH, BACKEND } from '../config.js';
import { getSession } from '../ACCOUNT SETTINGS/auth.js';

const SIZE = 1024;
const loadImg = (src) => new Promise((ok, no) => {
  const i = new Image();
  i.crossOrigin = 'anonymous';
  i.onload = () => ok(i); i.onerror = no; i.src = src;
});
const b64 = (blob) => new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.readAsDataURL(blob); });

/** Live camera frame -> JPEG blob, downscaled to 1024 px. */
export function snap(video) {
  const k = Math.min(1, SIZE / Math.max(video.videoWidth, video.videoHeight));
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(video.videoWidth * k), height: Math.round(video.videoHeight * k) });
  c.getContext('2d').drawImage(video, 0, 0, c.width, c.height);
  return new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.85));
}

// Zoom- and rotation-tolerant on-device similarity.
// Combines:
// 1. Color histogram (0.2 weight) - robust but non-specific.
// 2. 8x8 luminance grid similarity (0.4 weight) - structural layout.
// 3. dHash gradient comparison (0.4 weight) - highly structural/contrast-based.
// Result scores > 0.55 are likely matches, >0.4 are potential.
function histOf(img, w = 64, h = 64) {
  const g = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h).data, hist = new Float32Array(64), n = w * h;
  for (let i = 0; i < n; i++) {
    const r = d[i * 4], gr = d[i * 4 + 1], b = d[i * 4 + 2];
    hist[(r >> 6) * 16 + (gr >> 6) * 4 + (b >> 6)] += 1 / n;
  }
  return hist;
}
function histOverlap(a, b) {
  return a.reduce((s, v, i) => s + Math.min(v, b[i]), 0);
}
function cells(img, gw = 8, gh = 8) {
  const g = Object.assign(document.createElement('canvas'), { width: gw, height: gh }).getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, gw, gh);
  const d = g.getImageData(0, 0, gw, gh).data;
  const out = [];
  for (let i = 0; i < gw * gh; i++) {
    const r = d[i * 4], gr = d[i * 4 + 1], b = d[i * 4 + 2];
    out.push({ r, gr, b, lum: 0.299 * r + 0.587 * gr + 0.114 * b });
  }
  return out;
}
function cellSim(a, b) {
  let d = 0;
  for (let i = 0; i < a.length; i++) {
    const dr = a[i].r - b[i].r, dg = a[i].gr - b[i].gr, db = a[i].b - b[i].b;
    d += Math.sqrt(dr * dr + dg * dg + db * db) / 441.67;
  }
  return Math.max(0, 1 - d / a.length);
}
function dHash(img, w = 9, h = 8) {
  const g = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h).data;
  let b = 0;
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const p1 = 0.299*d[(y*w+x)*4]+0.587*d[(y*w+x)*4+1]+0.114*d[(y*w+x)*4+2];
      const p2 = 0.299*d[(y*w+x+1)*4]+0.587*d[(y*w+x+1)*4+1]+0.114*d[(y*w+x+1)*4+2];
      if (p1 > p2) b |= 1 << (y * 8 + x);
    }
  }
  return b;
}
function dHashSim(a, b) {
  let diff = 0, val = a ^ b;
  for (; val; diff++) val &= val - 1;
  return 1 - diff / 64;
}

function rotateCanvas(img, deg) {
  const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height });
  const g = c.getContext('2d');
  g.translate(c.width / 2, c.height / 2);
  g.rotate((deg * Math.PI) / 180);
  g.drawImage(img, -img.width / 2, -img.height / 2);
  return c;
}
function subCrop(img, sx, sy, sw, sh) {
  const c = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }).getContext('2d');
  c.drawImage(img, img.width * sx, img.height * sy, img.width * sw, img.height * sh, 0, 0, 64, 64);
  return c.canvas;
}
function refVariants(img) {
  const out = [img];
  out.push(subCrop(img, 0.2, 0.2, 0.6, 0.6));
  out.push(subCrop(img, 0, 0, 0.5, 1));
  out.push(subCrop(img, 0, 0.5, 0.5, 1));
  out.push(subCrop(img, 0, 0.5, 1, 0.5));
  out.push(subCrop(img, 0.5, 0.5, 0.5, 0.5));
  return out;
}
function compare(refImg, myImg) {
  const refs = refVariants(refImg);
  const refCells = refs.map(c => ({ hist: histOf(c), cells: cells(c), hash: dHash(c) }));

  let best = 0;
  for (const deg of [0, 90, 180, 270]) {
    const u = deg === 0 ? myImg : rotateCanvas(myImg, deg);
    const uCells = cells(u);
    const uHist = histOf(u);
    const uHash = dHash(u);
    for (const rd of refCells) {
      const cs = histOverlap(rd.hist, uHist);
      const ls = cellSim(rd.cells, uCells);
      const ds = dHashSim(rd.hash, uHash);
      // dHash and layout (structural) are much more discriminative than color.
      const combined = cs * 0.2 + ls * 0.4 + ds * 0.4;
      if (combined > best) best = combined;
    }
  }
  const similarity = Math.round(Math.min(1, Math.max(0, best)) * 100);
  return { similarity, matchedFeatures: best > 0.55 ? ['colors', 'layout'] : (best > 0.4 ? ['colors'] : []) };
}

export async function judge(spot, photo, gps) {
  const url = URL.createObjectURL(photo);
  try {
    const local = compare(await loadImg(spot.referencePhoto), await loadImg(url));
    if (local.similarity < MATCH.precheckMin) return { ...local, reason: 'This doesn’t look like the reference place yet.' };
    if (!BACKEND.matchUrl) return { ...local, reason: 'Checked on this device only. The AI check turns on with the backend.' };
    const res = await fetch(BACKEND.matchUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getSession()?.token ?? ''}` },
      body: JSON.stringify({ spotId: spot.id, photo: await b64(photo), gps })
    });
    if (!res.ok) return { error: true };
    return await res.json();
  } finally { URL.revokeObjectURL(url); }
}
