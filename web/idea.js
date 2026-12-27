// The "Idea" tab: small experiments that show why the transform works.
import { sound } from './fourier.js';

const $ = (id) => document.getElementById(id), TAU = 2 * Math.PI;
const path = (points) => points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');

/** A mix of three waves, and the share of a test wave with speed k in it. */
export const MIX = [{ speed: 2, strength: 1 }, { speed: 5, strength: 0.6 }, { speed: 9, strength: 0.35 }];
export const mix = (t) => MIX.reduce((s, w) => s + w.strength * Math.sin(TAU * w.speed * t), 0);
export function share(k, steps = 720) {
  let sum = 0;
  for (let i = 0; i < steps; i++) sum += mix(i / steps) * Math.sin(TAU * k * (i / steps));
  return (2 * sum) / steps;
}
/** The first `count` waves of a square wave that jumps between -1 and 1. */
export const square = (count) => Array.from({ length: 2 * count - 1 }, (_, i) => ({ strength: i % 2 ? 0 : 4 / (Math.PI * (i + 1)), shift: -Math.PI / 2 }));

function findWave() {
  const k = +$('test').value, W = 680, at = (f, y, h) => Array.from({ length: 721 }, (_, i) => [(i / 720) * W, y - f(i / 720) * h]);
  const product = (t) => mix(t) * Math.sin(TAU * k * t), area = (sign) => `${path(at((t) => Math.max(0, sign * product(t)) * sign, 300, 34))}L${W} 300L0 300Z`;
  $('match').innerHTML = `<text x="0" y="16">The mix</text><path class="both" d="${path(at(mix, 74, 26))}"/><text x="0" y="140">A test wave that goes around ${k} ${k === 1 ? 'time' : 'times'}</text><path class="blue" d="${path(at((t) => Math.sin(TAU * k * t), 178, 26))}"/><text x="0" y="238">Both multiplied</text><path class="up" d="${area(1)}"/><path class="down" d="${area(-1)}"/><path class="thin" d="M0 300H${W}"/>`;
  const s = share(k), found = s > 0.05;
  $('test-out').value = k;
  $('match-says').textContent = found ? `More blue than red. Twice the average is ${s.toFixed(2)}, so this wave is in the mix with a strength of ${s.toFixed(2)}.` : 'Blue and red cancel out. The average is 0, so this wave is not in the mix.';
}

function corners() {
  const count = +$('odd').value, list = square(count), W = 680, points = Array.from({ length: 1361 }, (_, i) => [i / 2, sound(list, i / 1360)]), top = Math.max(...points.map((p) => p[1]));
  $('corner').innerHTML = `<path class="pale" d="M0 40H340V180H${W}"/><path class="red" d="${path(points.map(([x, v]) => [x, 110 - v * 70]))}"/>`;
  $('odd-out').value = count;
  $('corner-says').textContent = count === 1 ? 'One wave, and no corner yet.' : `The highest point is ${((top - 1) / 2 * 100).toFixed(0)}% of the jump too high. More waves make this peak narrower, but never lower than about 9%.`;
}

/** The pattern of the fast way for eight numbers: three rounds, in which pairs are joined. */
function butterflies() {
  const x = (r) => 70 + r * 170, y = (i) => 22 + i * 34, order = [0, 4, 2, 6, 1, 5, 3, 7];
  let lines = '', dots = '';
  for (let r = 0; r < 3; r++) for (let i = 0; i < 8; i++) for (const j of [i, i ^ (1 << r)]) lines += `<path class="${i & (1 << r) ? 'red' : 'blue'}" d="M${x(r)} ${y(i)}L${x(r + 1)} ${y(j)}"/>`;
  for (let r = 0; r < 4; r++) for (let i = 0; i < 8; i++) dots += `<circle cx="${x(r)}" cy="${y(i)}" r="6"/>`;
  $('fast').innerHTML = `${lines}${dots}${order.map((n, i) => `<text class="end" x="54" y="${y(i) + 6}">${n}</text><text x="${x(3) + 16}" y="${y(i) + 6}">${i}</text>`).join('')}`;
}

let started = false;
export function openIdea() {
  if (started) return;
  started = true;
  $('test').oninput = findWave; $('odd').oninput = corners;
  findWave(); corners(); butterflies();
}
