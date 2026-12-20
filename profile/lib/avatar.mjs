import sharp from 'sharp';

/**
 * Reads an avatar portrait photo, crops around the face, resizes to 40x40,
 * flood-fills the plain background to shade 0 (empty square), and quantizes
 * foreground luminance into shades 1 (lightest) .. 6 (darkest).
 */
export async function buildAvatarGrid(imagePath, gridSize = 40) {
  const meta = await sharp(imagePath).metadata();
  const imgW = meta.width;
  const imgH = meta.height;

  // Square face crop framed tightly around head, hair, face, and upper collar
  const cropSize = Math.round(Math.min(imgW * 0.58, imgH * 0.58));
  const left = Math.max(0, Math.round((imgW - cropSize) / 2));
  const top = Math.max(0, Math.min(imgH - cropSize, Math.round(imgH * 0.17)));

  const { data, info } = await sharp(imagePath)
    .extract({ left, top, width: cropSize, height: cropSize })
    .resize(gridSize, gridSize, { fit: 'cover', kernel: sharp.kernel.lanczos3 })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const w = info.width;
  const h = info.height;
  const total = w * h;

  // Average the top-left, top-right, and top-center border pixels to estimate background color
  const samples = [];
  for (let x = 0; x < w; x += 1) {
    if (x < 6 || x >= w - 6 || (x >= Math.floor(w / 2) - 2 && x <= Math.floor(w / 2) + 2)) {
      const idx = x * 3;
      samples.push([data[idx], data[idx + 1], data[idx + 2]]);
    }
  }
  const bgR = samples.reduce((s, c) => s + c[0], 0) / samples.length;
  const bgG = samples.reduce((s, c) => s + c[1], 0) / samples.length;
  const bgB = samples.reduce((s, c) => s + c[2], 0) / samples.length;

  const isBgLike = (i) => {
    const r = data[i * 3];
    const g = data[i * 3 + 1];
    const b = data[i * 3 + 2];
    const dist = Math.hypot(r - bgR, g - bgG, b - bgB);
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    // Plain off-white background is close to edge sample color and bright
    return dist < 26 && lum > 175;
  };

  // Flood-fill from top, left, and right edges (stop above bottom shirt collar)
  const bgMask = new Uint8Array(total);
  const queue = [];
  const pushIfBg = (x, y) => {
    if (x < 0 || x >= w || y < 0 || y >= h) return;
    const idx = y * w + x;
    if (bgMask[idx]) return;
    if (isBgLike(idx)) {
      bgMask[idx] = 1;
      queue.push(idx);
    }
  };

  for (let x = 0; x < w; x += 1) pushIfBg(x, 0);
  for (let y = 0; y < Math.floor(h * 0.85); y += 1) {
    pushIfBg(0, y);
    pushIfBg(w - 1, y);
  }

  let head = 0;
  while (head < queue.length) {
    const idx = queue[head++];
    const x = idx % w;
    const y = (idx - x) / w;
    pushIfBg(x - 1, y);
    pushIfBg(x + 1, y);
    pushIfBg(x, y - 1);
    pushIfBg(x, y + 1);
  }

  // Gather foreground luminance values for contrast stretching (5th–95th percentile)
  const lums = new Float32Array(total);
  const fgLums = [];
  for (let i = 0; i < total; i += 1) {
    const lum = 0.299 * data[i * 3] + 0.587 * data[i * 3 + 1] + 0.114 * data[i * 3 + 2];
    lums[i] = lum;
    if (!bgMask[i]) fgLums.push(lum);
  }

  fgLums.sort((a, b) => a - b);
  const low = fgLums.length ? fgLums[Math.floor(fgLums.length * 0.04)] : 0;
  const high = fgLums.length ? fgLums[Math.floor(fgLums.length * 0.96)] : 255;
  const span = Math.max(1, high - low);

  // Produce grid of shade indices: 0 = empty background, 1 = lightest foreground, 6 = darkest
  const grid = [];
  for (let y = 0; y < h; y += 1) {
    const row = [];
    for (let x = 0; x < w; x += 1) {
      const idx = y * w + x;
      if (bgMask[idx]) {
        row.push(0);
      } else {
        // Normalize luminance to [0, 1] where 0 = lightest, 1 = darkest
        const normLight = Math.max(0, Math.min(1, (lums[idx] - low) / span));
        const darkness = 1 - normLight;
        const shade = Math.max(1, Math.min(6, Math.floor(darkness * 5.999) + 1));
        row.push(shade);
      }
    }
    grid.push(row);
  }

  return grid;
}
