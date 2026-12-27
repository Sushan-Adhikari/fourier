import { circles, joints, resample, overtones, sound, spectrum, strongest, picture, opposite } from './fourier.js';
import { openIdea } from './idea.js';

const $ = (id) => document.getElementById(id);
const BLUE = '#2a46e0', RED = '#ff5a4d', BOTH = '#2a1944', PALE = '#cfd7fb', TAU = 2 * Math.PI;
const button = (text, onclick) => Object.assign(document.createElement('button'), { textContent: text, onclick });
const read = (input, text) => { input.parentElement.querySelector('output').value = text; };

// Keeps a canvas as sharp as the screen and calls paint(pen, width, height).
function surface(canvas, paint, resized = () => {}) {
  const pen = canvas.getContext('2d'), s = { width: 0, height: 0, paint: () => {
    if (!s.width) return;
    pen.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    pen.clearRect(0, 0, s.width, s.height); pen.lineJoin = pen.lineCap = 'round';
    paint(pen, s.width, s.height);
  } };
  new ResizeObserver(() => {
    s.width = canvas.clientWidth; s.height = canvas.clientHeight;
    canvas.width = s.width * devicePixelRatio; canvas.height = s.height * devicePixelRatio;
    s.paint(); resized();
  }).observe(canvas);
  return s;
}
const stroke = (pen, points, colour, width, closed) => {
  pen.beginPath(); points.forEach(([x, y]) => pen.lineTo(x, y)); if (closed) pen.closePath();
  pen.strokeStyle = colour; pen.lineWidth = width; pen.stroke();
};

// ---------- Tabs ----------
const tabs = [...document.querySelectorAll('[role=tab]')];
function openTab(tab, focus) {
  tabs.forEach((t) => {
    const on = t === tab; t.ariaSelected = String(on); t.tabIndex = on ? 0 : -1;
    $(t.getAttribute('aria-controls')).hidden = !on;
  });
  if (focus) tab.focus();
  history.replaceState(null, '', '#' + tab.getAttribute('aria-controls'));
  silence();
  if (tab.id === 'tab-idea') openIdea();
}
tabs.forEach((t, i) => {
  t.onclick = () => openTab(t);
  t.onkeydown = (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) openTab(tabs[(i + d + tabs.length) % tabs.length], true); };
});

// ---------- Line ----------
const N = 512, around = (n, f) => Array.from({ length: n }, (_, i) => f((TAU * i) / n, i));
const SHAPES = { // about 2.4 wide, y down
  Mountains: [[-1.3, .45], [-.95, -.1], [-.8, .03], [-.45, -.55], [-.3, -.35], [-.2, -.43], [.15, -.9], [.4, -.45], [.5, -.53], [.8, -.05], [.95, -.17], [1.3, .45]],
  Heart: around(200, (a) => [Math.sin(a) ** 3, -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16]),
  Star: around(10, (a, i) => [(i % 2 ? .42 : 1) * Math.sin(a), -(i % 2 ? .42 : 1) * Math.cos(a)]),
  Flower: around(300, (a) => [(.65 + .35 * Math.cos(6 * a)) * Math.cos(a), (.65 + .35 * Math.cos(6 * a)) * Math.sin(a)]),
};
let points, all, on, trail = [], drawing = null, time = 0, pointed = null;
let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;
const scale = () => Math.min(board.width / 2.8, board.height / 2.3);

const board = surface($('board'), (pen, w, h) => {
  const s = scale();
  pen.translate(w / 2, h / 2 + s * .06);
  const px = (list) => list.map(([x, y]) => [x * s, y * s]);
  if (drawing) return stroke(pen, px(drawing), BLUE, 4);
  if (!points) return;
  stroke(pen, px(points), PALE, 7, true);
  const some = all.filter((c) => on.has(c.speed)), arms = px(joints(some, time));
  pen.globalCompositeOperation = 'multiply';
  if (playing) { stroke(pen, px(trail), '#ffd3cf', 3, true); stroke(pen, px(trail.slice(0, Math.round(time * N) + 1)), RED, 4); } else stroke(pen, px(trail), RED, 4, true);
  some.forEach(({ speed, radius }, i) => {
    if (radius * s < 1.5 || speed === 0) return;
    pen.beginPath(); pen.arc(...(arms[i - 1] ?? [0, 0]), radius * s, 0, 7);
    pen.strokeStyle = BLUE; pen.lineWidth = speed === pointed ? 4 : 1; pen.stroke();
  });
  stroke(pen, on.has(0) ? arms : [[0, 0], ...arms], BOTH, 1.8);
  const tip = arms.at(-1) ?? [0, 0];
  pen.beginPath(); pen.arc(...tip, 5.5, 0, 7); pen.fillStyle = BOTH; pen.fill();
}, () => { if (points) refresh(); });

const REACH = 24; // the recipe shows speeds from -24 to 24
const lineRecipe = surface($('line-recipe'), (pen, w, h) => {
  if (!points) return;
  const step = w / (2 * REACH + 1), top = all[1]?.radius || 1;
  for (const c of all) {
    if (Math.abs(c.speed) > REACH || !c.speed) continue;
    const x = (c.speed + REACH) * step, tall = Math.max(3, Math.sqrt(c.radius / top) * (h - 8));
    pen.fillStyle = on.has(c.speed) ? (c.speed === pointed ? RED : BLUE) : PALE;
    pen.beginPath(); pen.roundRect(x + step * .14, h - tall, step * .72, tall, 3); pen.fill();
  }
});
function refresh(note) {
  const some = all.filter((c) => on.has(c.speed));
  trail = around(N, (_, k) => joints(some, k / N).at(-1) ?? [0, 0]);
  const off = Math.sqrt(points.reduce((sum, [x, y], k) => sum + (trail[k][0] - x) ** 2 + (trail[k][1] - y) ** 2, 0) / N) * scale();
  $('line-note').textContent = note ?? (off < .1 ? 'The drawing is the same as your line.' : `The drawing is about ${off < 10 ? off.toFixed(1) : Math.round(off)} pixels away from your line. Press a bar to take a circle out or put it back.`);
  read($('line-count'), some.length - on.has(0)); board.paint(); lineRecipe.paint();
}
const chosen = () => Math.min(N - 1, Math.round(N ** (($('line-count').value - 1) / 99))); // slow at first
function takeStrongest() { on = new Set(all.slice(0, chosen() + 1).map((c) => c.speed)); refresh(); }
function useLine(line) { points = resample(line, N); all = circles(points); time = 0; takeStrongest(); }

const spot = (e, canvas) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
const onBoard = (e) => { const [x, y] = spot(e, $('board')), s = scale(); return [(x - board.width / 2) / s, (y - board.height / 2) / s - .06]; };
$('board').onpointerdown = (e) => { $('board').setPointerCapture(e.pointerId); drawing = [onBoard(e)]; board.paint(); };
$('board').onpointermove = (e) => { if (drawing) { drawing.push(onBoard(e)); board.paint(); } };
$('board').onpointerup = $('board').onpointercancel = () => {
  if (!drawing) return;
  const line = drawing; drawing = null;
  if (line.reduce((d, p, i) => d + (i && Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1])), 0) > .2) useLine(line); else board.paint(); // a tap is not a drawing
};
const barAt = (e) => { const speed = Math.floor((spot(e, $('line-recipe'))[0] / lineRecipe.width) * (2 * REACH + 1)) - REACH; return speed || null; };
$('line-recipe').onpointermove = (e) => { pointed = barAt(e); lineRecipe.paint(); if (!playing) board.paint(); };
$('line-recipe').onpointerleave = () => { pointed = null; lineRecipe.paint(); if (!playing) board.paint(); };
$('line-recipe').onclick = (e) => { const speed = barAt(e); if (speed) { if (!on.delete(speed)) on.add(speed); refresh(); } };
$('line-count').oninput = takeStrongest;
$('shapes').append(...Object.entries(SHAPES).map(([name, line]) => button(name, () => useLine(line))));
const playLabel = () => { $('line-play').textContent = playing ? 'Pause' : 'Play'; };
$('line-play').onclick = () => { playing = !playing; playLabel(); board.paint(); };
let last = 0;
function tick(now) {
  if (playing && !drawing && points && !$('line').hidden) { time = (time + Math.min(now - last, 60) / 11000) % 1; board.paint(); }
  last = now; requestAnimationFrame(tick);
}

// ---------- Sound ----------
const HIGH = 16, M = 1024;
const WAVES = {
  Smooth: (t) => Math.sin(TAU * t), Square: (t) => (t < .5 ? .8 : -.8), Saw: (t) => .9 - 1.8 * t,
  Triangle: (t) => .9 * (1 - 4 * Math.abs(((t + .25) % 1) - .5)), Pluck: (t) => (t < .2 ? t / .2 : (1 - t) / .8) * 1.8 - .9,
};
let recipe, audio, voices = new Map(), drawn = null, before = null;
const wave = surface($('wave'), (pen, w, h) => {
  const y = (v) => h / 2 - v * h * .4, curve = (f) => Array.from({ length: 401 }, (_, i) => [(w * i) / 400, y(f(i / 400))]);
  if (drawn) return stroke(pen, Array.from(drawn, (v, i) => [(w * i) / M, y(v)]), BLUE, 4);
  if (!recipe) return;
  pen.globalCompositeOperation = 'multiply';
  recipe.forEach((o, i) => { if (o.strength > .02) stroke(pen, curve((t) => sound([...Array(i).fill({ strength: 0, shift: 0 }), o], t)), i % 2 ? '#ffb9b3' : '#b7c3fa', 2.5); });
  stroke(pen, curve((t) => sound(recipe, t)), BOTH, 4);
});
const pulls = Array.from({ length: HIGH }, (_, i) => {
  const input = Object.assign(document.createElement('input'), { type: 'range', min: 0, max: 1, step: .01, ariaLabel: i ? `Overtone ${i + 1}, ${i + 1} times as fast` : 'The note itself' });
  input.oninput = () => { recipe[i].strength = +input.value; retune(); };
  return input;
});
$('overtones').append(...pulls);
function useWave(values) { recipe = overtones(values, HIGH); pulls.forEach((p, i) => { p.value = recipe[i].strength; }); retune(); }
const periodic = () => { // the browser wants cosine and sine parts, starting with a zero for silence
  const cos = [0], sin = [0];
  for (const { strength, shift } of recipe) { cos.push(strength * Math.cos(shift)); sin.push(-strength * Math.sin(shift)); }
  return audio.createPeriodicWave(Float32Array.from(cos), Float32Array.from(sin));
};
const audible = () => recipe.some((o) => o.strength > .004);
function retune() {
  wave.paint();
  const count = recipe.filter((o) => o.strength > .02).length;
  $('sound-note').textContent = `${count} ${count === 1 ? 'wave' : 'waves'} in this sound.`;
  if (audio && audible()) for (const v of voices.values()) v.tone.setPeriodicWave(periodic());
}
function press(key, pitch) {
  if (voices.has(key) || !audible()) return;
  audio ??= new AudioContext(); audio.resume();
  const tone = audio.createOscillator(), volume = audio.createGain(), now = audio.currentTime;
  tone.setPeriodicWave(periodic()); tone.frequency.value = pitch;
  volume.gain.setValueAtTime(0, now); volume.gain.linearRampToValueAtTime(.16, now + .02);
  tone.connect(volume).connect(audio.destination); tone.start();
  voices.set(key, { tone, volume }); key.classList.add('on');
}
function release(key) {
  const v = voices.get(key); if (!v) return;
  const now = audio.currentTime;
  v.volume.gain.cancelScheduledValues(now); v.volume.gain.setTargetAtTime(0, now, .05); v.tone.stop(now + .4);
  voices.delete(key); key.classList.remove('on');
}
function silence() { [...voices.keys()].forEach(release); }
$('keys').append(...[['C', 0], ['D', 2], ['E', 4], ['F', 5], ['G', 7], ['A', 9], ['B', 11], ['C', 12]].map(([name, up]) => {
  const key = button(name), pitch = 261.63 * 2 ** (up / 12);
  key.onpointerdown = (e) => { key.setPointerCapture(e.pointerId); press(key, pitch); };
  key.onpointerup = key.onpointercancel = key.onblur = () => release(key);
  key.onkeydown = (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) press(key, pitch); };
  key.onkeyup = () => release(key);
  key.oncontextmenu = (e) => e.preventDefault();
  return key;
}));
addEventListener('blur', silence);
$('waves').append(...Object.entries(WAVES).map(([name, f]) => button(name, () => useWave(Array.from({ length: M }, (_, i) => f(i / M))))));
function drawWave(e) {
  const [x, y] = spot(e, $('wave')), i = Math.max(0, Math.min(M - 1, Math.round((x / wave.width) * M))), v = Math.max(-1, Math.min(1, (wave.height / 2 - y) / (wave.height * .4)));
  const [j, u] = before ?? [i, v], from = Math.min(i, j), to = Math.max(i, j);
  for (let k = from; k <= to; k++) drawn[k] = i === j ? v : u + ((v - u) * (k - j)) / (i - j);
  before = [i, v]; wave.paint();
}
$('wave').onpointerdown = (e) => { $('wave').setPointerCapture(e.pointerId); drawn = Array.from({ length: M }, (_, i) => Math.max(-1, Math.min(1, sound(recipe, i / M)))); before = null; drawWave(e); };
$('wave').onpointermove = (e) => { if (drawn) drawWave(e); };
$('wave').onpointerup = $('wave').onpointercancel = () => { if (drawn) { const d = drawn; drawn = null; useWave(d); } };

// ---------- Picture ----------
const P = 256, photo = $('photo').getContext('2d'), dots = $('dots').getContext('2d');
let source, waves, glow, shown, kept, rubbing = false, cursor = [P / 2 + 40, P / 2], keyboard = false, waiting = false;
function mountains(stripes) {
  const c = new OffscreenCanvas(P, P), pen = c.getContext('2d'), sky = pen.createLinearGradient(0, 0, 0, P);
  sky.addColorStop(0, '#8a8a8a'); sky.addColorStop(1, '#f0f0f0'); pen.fillStyle = sky; pen.fillRect(0, 0, P, P);
  pen.fillStyle = '#f4f4f4'; pen.beginPath(); pen.arc(196, 58, 19, 0, 7); pen.fill();
  const ridge = (grey, list) => { pen.fillStyle = grey; pen.beginPath(); pen.moveTo(0, P); list.forEach(([x, y]) => pen.lineTo(x, y)); pen.lineTo(P, P); pen.fill(); };
  ridge('#929292', [[0, 150], [38, 104], [58, 122], [112, 44], [134, 78], [150, 70], [198, 132], [222, 112], [256, 150]]);
  pen.fillStyle = '#fafafa'; pen.beginPath();
  [[84, 78], [112, 44], [134, 78], [124, 90], [114, 74], [103, 95], [95, 80]].forEach(([x, y]) => pen.lineTo(x, y)); pen.fill();
  ridge('#6c6c6c', [[0, 186], [44, 152], [84, 178], [140, 140], [196, 182], [256, 148]]);
  ridge('#333', [[0, 214], [60, 196], [130, 220], [200, 192], [256, 212]]);
  pen.fillStyle = '#1c1c1c';
  for (let x = 6; x < P; x += 21) { const y = 224 + 8 * Math.sin(x), t = 26 + 7 * Math.sin(3 * x); pen.beginPath(); pen.moveTo(x - 8, y + 14); pen.lineTo(x, y - t); pen.lineTo(x + 8, y + 14); pen.fill(); }
  const data = pen.getImageData(0, 0, P, P).data;
  return Float64Array.from({ length: P * P }, (_, i) => data[i * 4] + (stripes ? 46 * Math.cos((TAU * (34 * (i % P) + 21 * Math.floor(i / P))) / P) : 0));
}
function usePicture(grey) {
  source = grey; waves = spectrum(grey, P);
  glow = waves.re.map((x, i) => Math.log1p(Math.hypot(x, waves.im[i])));
  const top = Math.max(...glow.subarray(1)), low = top * .35;
  glow = glow.map((g) => Math.max(0, Math.min(1, (g - low) / (top - low))));
  // a single strong wave is one point: make it large enough to see
  shown = glow.map((g, i) => { let m = g; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) m = Math.max(m, glow[((i + v * P + P * P) % (P * P) + u + P * P) % (P * P)] - .22); return m; });
  bringBack();
}
function bringBack() { $('keep').value = 100; kept = new Uint8Array(P * P).fill(1); showPicture(); }
const middle = (i) => ((Math.floor(i / P) + P / 2) % P) * P + ((i % P + P / 2) % P); // puts the slowest wave in the middle
function showPicture() {
  const grey = picture(waves, kept, P), a = photo.createImageData(P, P), b = dots.createImageData(P, P);
  let error = 0, count = 0;
  grey.forEach((g, i) => {
    a.data.fill(g, i * 4, i * 4 + 3); a.data[i * 4 + 3] = 255;
    error += Math.abs(g - source[i]); count += kept[i];
    const j = middle(i) * 4, v = shown[i];
    b.data.set(kept[i] ? [30 + 225 * v ** 2, 30 + 215 * v ** 1.4, 60 + 195 * v ** .8, 255] : [255, 90, 77, 255], j);
  });
  photo.putImageData(a, 0, 0); dots.putImageData(b, 0, 0);
  if (keyboard) { dots.strokeStyle = '#fff'; dots.lineWidth = 1.5; dots.beginPath(); dots.arc(...cursor, 7, 0, 7); dots.stroke(); }
  const part = (100 * count) / (P * P);
  read($('keep'), `${part >= 10 ? Math.round(part) : part.toFixed(1)}%`);
  $('picture-note').textContent = count === P * P ? 'All 65,536 waves are here.' : `${count.toLocaleString('en')} of 65,536 waves are left. Brightness changed by ${(error / (P * P)).toFixed(1)} of 255 on average.`;
}
const soon = () => { if (!waiting) { waiting = true; requestAnimationFrame(() => { waiting = false; showPicture(); }); } };
function rub(x, y) {
  for (let v = -6; v <= 6; v++) for (let u = -6; u <= 6; u++) {
    const c = Math.round(x) + u, r = Math.round(y) + v;
    if (u * u + v * v > 38 || c < 0 || r < 0 || c >= P || r >= P) continue;
    const i = middle(r * P + c);
    if (i) kept[i] = kept[opposite(i, P)] = 0; // place 0 is the average brightness
  }
  soon();
}
const rubAt = (e) => { const [x, y] = spot(e, $('dots')), f = P / $('dots').clientWidth; rub(x * f, y * f); };
$('dots').onpointerdown = (e) => { keyboard = false; $('dots').setPointerCapture(e.pointerId); rubbing = true; rubAt(e); };
$('dots').onpointermove = (e) => { if (rubbing) rubAt(e); };
$('dots').onpointerup = $('dots').onpointercancel = () => { rubbing = false; };
$('dots').onkeydown = (e) => {
  const d = { ArrowLeft: [-4, 0], ArrowRight: [4, 0], ArrowUp: [0, -4], ArrowDown: [0, 4] }[e.key];
  if (d) { cursor = cursor.map((c, i) => Math.max(0, Math.min(P - 1, c + d[i]))); keyboard = true; soon(); } else if (e.key === ' ') { keyboard = true; rub(...cursor); } else return;
  e.preventDefault();
};
$('dots').onblur = () => { keyboard = false; soon(); };
$('keep').oninput = () => { kept = strongest(waves, 10 ** ((+$('keep').value - 100) / 33)); soon(); }; // 100% down to 0.1%
$('striped').onclick = () => usePicture(mountains(true)); $('plain').onclick = () => usePicture(mountains(false)); $('again').onclick = bringBack;
$('open').onclick = () => $('file').click();
$('file').onchange = async () => {
  const [file] = $('file').files; if (!file) return;
  try {
    const image = await createImageBitmap(file), side = Math.min(image.width, image.height), pen = new OffscreenCanvas(P, P).getContext('2d');
    pen.fillStyle = '#fff'; pen.fillRect(0, 0, P, P);
    pen.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, P, P);
    const { data } = pen.getImageData(0, 0, P, P);
    usePicture(Float64Array.from({ length: P * P }, (_, i) => .299 * data[i * 4] + .587 * data[i * 4 + 1] + .114 * data[i * 4 + 2]));
  } catch { $('picture-note').textContent = 'This file could not be opened as a picture. Try a JPG or PNG.'; }
  $('file').value = '';
};

useLine(SHAPES.Mountains); playLabel(); useWave(Array.from({ length: M }, (_, i) => WAVES.Square(i / M))); usePicture(mountains(true));
openTab(tabs.find((t) => '#' + t.getAttribute('aria-controls') === location.hash) ?? tabs[0]);
requestAnimationFrame(tick);
