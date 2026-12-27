// The fast Fourier transform, on arrays re and im whose length is a power of two. Works in place.
export function fft(re, im, inverse = false) {
  const n = re.length;
  if (n & (n - 1)) throw new Error('The length must be a power of two');
  for (let i = 1, j = 0; i < n; i++) { // sort by reversed bits: evens first, at every level
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let size = 2; size <= n; size *= 2) { // join pairs of halves
    const half = size / 2, step = ((inverse ? 2 : -2) * Math.PI) / size;
    for (let k = 0; k < half; k++) {
      const c = Math.cos(step * k), s = Math.sin(step * k);
      for (let a = k; a < n; a += size) {
        const b = a + half, x = re[b] * c - im[b] * s, y = re[b] * s + im[b] * c;
        re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y;
      }
    }
  }
  if (inverse) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}

// The same for a picture of size n by n: first every row, then every column.
export function fft2(re, im, n, inverse = false) {
  const r = new Float64Array(n), i = new Float64Array(n);
  for (let y = 0; y < n; y++) fft(re.subarray(y * n, (y + 1) * n), im.subarray(y * n, (y + 1) * n), inverse);
  for (let x = 0; x < n; x++) {
    for (let y = 0; y < n; y++) { r[y] = re[y * n + x]; i[y] = im[y * n + x]; }
    fft(r, i, inverse);
    for (let y = 0; y < n; y++) { re[y * n + x] = r[y]; im[y * n + x] = i[y]; }
  }
}

// ---------- A line is a sum of turning circles ----------
// n points at equal steps along a closed line.
export function resample(line, n) {
  const closed = [...line, line[0]], along = [0];
  for (let i = 1; i < closed.length; i++) along.push(along[i - 1] + Math.hypot(closed[i][0] - closed[i - 1][0], closed[i][1] - closed[i - 1][1]));
  let i = 1;
  return Array.from({ length: n }, (_, k) => {
    const want = (along.at(-1) * k) / n;
    while (i < along.length - 1 && along[i] < want) i++;
    const f = (want - along[i - 1]) / (along[i] - along[i - 1] || 1);
    return [0, 1].map((d) => closed[i - 1][d] + f * (closed[i][d] - closed[i - 1][d]));
  });
}

// One circle for each speed, largest first. Speed 0 is the centre and always comes first.
export function circles(points) {
  const n = points.length, re = Float64Array.from(points, (p) => p[0]), im = Float64Array.from(points, (p) => p[1]);
  fft(re, im);
  return Array.from(re, (_, k) => ({ speed: k < n / 2 ? k : k - n, radius: Math.hypot(re[k], im[k]) / n, angle: Math.atan2(im[k], re[k]) }))
    .sort((a, b) => (b.speed === 0) - (a.speed === 0) || b.radius - a.radius);
}

// Where the arms end at a time between 0 and 1. The last joint is the pen.
export function joints(list, time) {
  let x = 0, y = 0;
  return list.map(({ speed, radius, angle }) => {
    const a = angle + 2 * Math.PI * speed * time;
    x += radius * Math.cos(a); y += radius * Math.sin(a);
    return [x, y];
  });
}

// ---------- A sound is a sum of overtones ----------
// Strength and shift of the first `count` overtones of one drawn period.
export function overtones(wave, count) {
  const n = wave.length, re = Float64Array.from(wave), im = new Float64Array(n);
  fft(re, im);
  return Array.from({ length: count }, (_, i) => ({ strength: (2 * Math.hypot(re[i + 1], im[i + 1])) / n, shift: Math.atan2(im[i + 1], re[i + 1]) }));
}
export const sound = (list, t) => list.reduce((sum, { strength, shift }, i) => sum + strength * Math.cos(2 * Math.PI * (i + 1) * t + shift), 0);

// ---------- A picture is a sum of striped patterns ----------
export function spectrum(grey, n) {
  const re = Float64Array.from(grey), im = new Float64Array(n * n);
  fft2(re, im, n);
  return { re, im };
}

// The strongest waves that together make up this share. The average brightness (place 0) always stays.
export function strongest({ re, im }, share) {
  const size = re.map((x, i) => x * x + im[i] * im[i]), keep = new Uint8Array(size.length);
  const limit = Float64Array.from(size).sort()[Math.max(0, Math.min(size.length - 1, size.length - Math.round(size.length * share)))];
  size.forEach((s, i) => { keep[i] = s >= limit ? 1 : 0; });
  keep[0] = 1;
  return keep;
}

export function picture({ re, im }, keep, n) {
  const a = re.map((x, i) => (keep[i] ? x : 0)), b = im.map((x, i) => (keep[i] ? x : 0));
  fft2(a, b, n, true);
  return a;
}

// A real picture needs waves in pairs: this one, and the one that runs the opposite way.
export const opposite = (i, n) => ((n - Math.floor(i / n)) % n) * n + ((n - (i % n)) % n);
