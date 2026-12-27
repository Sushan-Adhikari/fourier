import test from 'node:test';
import assert from 'node:assert/strict';
import { fft, fft2, resample, circles, joints, overtones, sound, spectrum, strongest, picture, opposite } from '../web/fourier.js';

let seed = 11;
const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const noise = (n) => Float64Array.from({ length: n }, () => random() * 2 - 1);
const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) < e, `${a} is not ${b}`);

import { mix, share, square, MIX } from '../web/idea.js';

test('the fast way gives the same as the definition', () => {
  for (const n of [1, 2, 8, 64]) {
    const a = noise(n), b = noise(n), re = a.slice(), im = b.slice();
    fft(re, im);
    for (let k = 0; k < n; k++) {
      let x = 0, y = 0;
      for (let t = 0; t < n; t++) { const w = (-2 * Math.PI * k * t) / n; x += a[t] * Math.cos(w) - b[t] * Math.sin(w); y += a[t] * Math.sin(w) + b[t] * Math.cos(w); }
      near(re[k], x); near(im[k], y);
    }
    fft(re, im, true);
    a.forEach((v, i) => near(re[i], v)); b.forEach((v, i) => near(im[i], v));
  }
  assert.throws(() => fft(new Float64Array(6), new Float64Array(6)));
});

test('a picture: definition, way back, and Parseval', () => {
  const n = 8, p = noise(64), { re, im } = spectrum(p, n);
  for (let v = 0; v < n; v++) for (let u = 0; u < n; u++) {
    let x = 0, y = 0;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { const w = (-2 * Math.PI * (u * c + v * r)) / n; x += p[r * n + c] * Math.cos(w); y += p[r * n + c] * Math.sin(w); }
    near(re[v * n + u], x); near(im[v * n + u], y);
  }
  const energy = (a) => a.reduce((s, x) => s + x * x, 0);
  near(energy(p), (energy(re) + energy(im)) / 64);
  fft2(re, im, n, true);
  p.forEach((x, i) => near(re[i], x));
});

test('a line: all circles give it back, more circles are never worse, a circle needs one', () => {
  const points = Array.from({ length: 64 }, () => [random(), random()]), list = circles(points);
  const off = (some) => points.reduce((s, [x, y], k) => { const [a, b] = joints(some, k / 64).at(-1); return s + (a - x) ** 2 + (b - y) ** 2; }, 0);
  near(off(list), 0);
  for (let n = 2; n <= 64; n++) assert.ok(off(list.slice(0, n)) <= off(list.slice(0, n - 1)) + 1e-12);
  const round = circles(Array.from({ length: 64 }, (_, k) => [2 + Math.cos((2 * Math.PI * k) / 64), Math.sin((2 * Math.PI * k) / 64)]));
  near(round[1].radius, 1); assert.equal(round[1].speed, 1); near(round[2].radius, 0);
  assert.deepEqual(resample([[0, 0], [4, 0], [4, 4], [0, 4]], 4), [[0, 0], [4, 0], [4, 4], [0, 4]]);
});

test('a sound: a square wave has only odd overtones, of strength 4 / (pi k)', () => {
  const list = overtones(Array.from({ length: 1024 }, (_, i) => (i < 512 ? 1 : -1)), 9);
  list.forEach(({ strength }, i) => near(strength, (i + 1) % 2 ? 4 / (Math.PI * (i + 1)) : 0, 1e-3));
  const wave = Array.from({ length: 256 }, (_, i) => 0.7 * Math.sin((2 * Math.PI * i) / 256) + 0.2 * Math.cos((6 * Math.PI * i) / 256));
  const back = overtones(wave, 5);
  wave.forEach((v, i) => near(sound(back, i / 256), v));
});

test('a picture: waves are kept in pairs, and rubbing out two dots removes stripes', () => {
  const n = 32, plain = Float64Array.from({ length: n * n }, (_, i) => Math.exp(-(((i % n) - 16) ** 2 + (Math.floor(i / n) - 16) ** 2) / 90));
  const striped = plain.map((v, i) => v + 0.5 * Math.cos((2 * Math.PI * (9 * (i % n) + 4 * Math.floor(i / n))) / n));
  const s = spectrum(striped, n), keep = new Uint8Array(n * n).fill(1), dot = 4 * n + 9;
  keep[dot] = keep[opposite(dot, n)] = 0;
  picture(s, keep, n).forEach((v, i) => near(v, plain[i], 1e-3));
  const few = strongest(s, 0.05);
  few.forEach((k, i) => assert.equal(k, few[opposite(i, n)]));
  assert.ok(Math.abs(few.reduce((a, b) => a + b) - 0.05 * n * n) <= 2);
});

test('the experiments on the Idea tab show what the text says', () => {
  for (let k = 1; k <= 12; k++) assert.ok(Math.abs(share(k) - (MIX.find((w) => w.speed === k)?.strength ?? 0)) < 1e-9, `speed ${k}`);
  assert.ok(Math.abs(mix(0)) < 1e-12);
  for (const count of [5, 20, 60]) { // the peak beside a jump stays at about 9% of the jump
    const top = Math.max(...Array.from({ length: 8000 }, (_, i) => sound(square(count), i / 8000)));
    assert.ok(top > 1.17 && top < 1.2, `${count} waves: ${top}`);
  }
});
