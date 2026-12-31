// AvioWeave Foundation demo. window.demo exposes a small API for headless checks.
import {
  valueNoise2D, signedValueNoise2D, octaveNoise2D, signedFbmNoise2D,
  turbulenceNoise2D, billowNoise2D, ridgedNoise2D, domainWarpNoise2D,
  tileableValueNoise2D, createHashSeed, hash2D, registerHashLabel,
  createRandom, clamp, fract, lerp, smoothstep,
  normalizeAngle as wrapRadians, cardinalFromAngle, wrapWorldCoordinate, wrapLongitude,
  toGps, voronoiCells, relaxVoronoiSites,
} from './src/index.js';

const $ = (id) => document.getElementById(id);
const canvas = $('scene');
const ctx = canvas.getContext('2d');
const specOut = $('specOut');
const stats = $('stats');

const NOISE_FNS = {
  valueNoise2D: (seed, x, y) => valueNoise2D(seed, x, y),
  signedValueNoise2D: (seed, x, y) => signedValueNoise2D(seed, x, y),
  octaveNoise2D: (seed, x, y, o) => octaveNoise2D(seed, x, y, o),
  signedFbmNoise2D: (seed, x, y, o) => signedFbmNoise2D(seed, x, y, o),
  turbulenceNoise2D: (seed, x, y, o) => turbulenceNoise2D(seed, x, y, o),
  billowNoise2D: (seed, x, y, o) => billowNoise2D(seed, x, y, o),
  ridgedNoise2D: (seed, x, y, o) => ridgedNoise2D(seed, x, y, o),
  domainWarpNoise2D: (seed, x, y, o) => domainWarpNoise2D(seed, x, y, o),
  tileableValueNoise2D: (seed, x, y) => tileableValueNoise2D(seed, x, y, { width: 16, height: 16 }),
};
// These functions return values already in [0, 1].
const UNSIGNED = new Set(['valueNoise2D', 'octaveNoise2D', 'turbulenceNoise2D', 'tileableValueNoise2D']);

const GROUPS = { noise: 'grp-noise', hash: 'grp-hash', math: null, prng: 'grp-prng', position: null, voronoi: 'grp-voronoi' };

function showGroups(view) {
  for (const id of new Set(Object.values(GROUPS).filter(Boolean))) {
    $(id).hidden = GROUPS[view] !== id;
  }
}

function resize(w, h) {
  canvas.width = w;
  canvas.height = h;
}

// ------------------------------------------------------------------ Noise
function drawNoise() {
  resize(256, 256);
  const fnName = $('noiseFn').value;
  const seed = createHashSeed(Number($('noiseSeed').value) || 0);
  const scale = Number($('noiseScale').value);
  const octaves = Number($('noiseOctaves').value);
  const fn = NOISE_FNS[fnName];
  const unsigned = UNSIGNED.has(fnName);
  const img = ctx.createImageData(256, 256);
  let min = Infinity, max = -Infinity;
  const values = new Float64Array(256 * 256);
  for (let py = 0; py < 256; py += 1) {
    for (let px = 0; px < 256; px += 1) {
      const x = px / scale;
      const y = py / scale;
      const v = fn(seed, x, y, { octaves });
      values[py * 256 + px] = v;
      if (v < min) min = v;
      if (v > max) max = v;
    }
  }
  const range = max - min || 1;
  for (let i = 0; i < values.length; i += 1) {
    const v = values[i];
    const t = unsigned ? v : (v - min) / range;
    const g = Math.round(clamp(t, 0, 1) * 255);
    img.data[i * 4] = g;
    img.data[i * 4 + 1] = g;
    img.data[i * 4 + 2] = g;
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  stats.textContent = `${fnName}  min=${min.toFixed(3)} max=${max.toFixed(3)}`;
  specOut.textContent = `noise.${fnName}(seedHash=${seed}, x, y${fnName.includes('tileable') ? '' : fnName === 'valueNoise2D' || fnName === 'signedValueNoise2D' ? '' : ', { octaves: ' + octaves + ' }'})\nscale=${scale}  256x256 grid  value range [${min.toFixed(3)}, ${max.toFixed(3)}]`;
  return { fnName, seed, scale, octaves, min, max };
}

// ------------------------------------------------------------------ Hash
function drawHash() {
  resize(256, 256);
  const labels = $('hashLabels').value.split(',').map((s) => s.trim()).filter(Boolean);
  const grid = Number($('hashGrid').value);
  const colors = [
    [0xff, 0x55, 0x55], [0x55, 0xff, 0x99], [0x55, 0xaa, 0xff], [0xff, 0xcc, 0x33],
    [0xcc, 0x55, 0xff], [0x55, 0xff, 0xff], [0xff, 0x99, 0x55], [0x99, 0x99, 0x99],
  ];
  const userHashes = labels.map((label) => registerHashLabel(label));
  const seeds = userHashes.map((h) => createHashSeed(h));
  const img = ctx.createImageData(256, 256);
  const cell = 256 / grid;
  // Per-cell winner-take-all by comparing each label's hash2D output at that cell
  // -- this shows registerHashLabel really does give every label its own
  // distinct, spatially-independent field (no shared texture / no accidental
  // overlap), not just a single number.
  const counts = new Array(labels.length).fill(0);
  for (let gy = 0; gy < grid; gy += 1) {
    for (let gx = 0; gx < grid; gx += 1) {
      let bestIdx = 0;
      let bestVal = -Infinity;
      for (let i = 0; i < seeds.length; i += 1) {
        const h = hash2D(seeds[i], gx, gy);
        if (h > bestVal) { bestVal = h; bestIdx = i; }
      }
      counts[bestIdx] += 1;
      const [r, g, b] = colors[bestIdx % colors.length];
      for (let py = Math.floor(gy * cell); py < Math.floor((gy + 1) * cell); py += 1) {
        for (let px = Math.floor(gx * cell); px < Math.floor((gx + 1) * cell); px += 1) {
          const idx = (py * 256 + px) * 4;
          img.data[idx] = r; img.data[idx + 1] = g; img.data[idx + 2] = b; img.data[idx + 3] = 255;
        }
      }
    }
  }
  ctx.putImageData(img, 0, 0);
  // Real collision test: registerHashLabel's exact uint32 output checked for
  // duplicates across a large synthetic label population (your handful of
  // typed-in labels is far too few to ever collide by chance; 20k labels is
  // enough to be a meaningful stress test of the FNV-1a-style mixing).
  const sampleCount = 20000;
  const seenValues = new Set();
  let syntheticCollisions = 0;
  for (let i = 0; i < sampleCount; i += 1) {
    const value = registerHashLabel(`synthetic-label-${i}`);
    if (seenValues.has(value)) syntheticCollisions += 1;
    else seenValues.add(value);
  }
  const userCollisions = userHashes.length - new Set(userHashes).size;
  const summary = labels.map((label, i) => `${label} -> hash ${userHashes[i]}  wins ${counts[i]} cells (${(100 * counts[i] / (grid * grid)).toFixed(1)}%)`).join('\n');
  stats.textContent = `registerHashLabel x${labels.length}  grid=${grid}x${grid}  synthetic collisions=${syntheticCollisions}/${sampleCount}`;
  specOut.textContent = `registerHashLabel(label) -> stable uint32 per label (FNV-1a-style)\nhash2D(createHashSeed(labelHash), cellX, cellY) voted per cell (argmax across labels) -> color map\n\n${summary}\n\nCollision test: ${sampleCount} distinct synthetic labels -> ${syntheticCollisions} exact-value collisions.\nYour ${labels.length} entered labels -> ${userCollisions} collisions among themselves.`;
  return { labels, grid, counts, userHashes, syntheticCollisions, sampleCount, userCollisions };
}

// ------------------------------------------------------------------ Math
function drawMath() {
  resize(640, 420);
  ctx.fillStyle = '#060d14';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const panels = [
    { title: 'clamp(x, -1, 1)', fn: (x) => clamp(x, -1, 1), xmin: -2, xmax: 2 },
    { title: 'fract(x)', fn: (x) => fract(x), xmin: -2, xmax: 2 },
    { title: 'lerp(0, 1, t) & smoothstep(0, 1, t)', fn: (x) => lerp(0, 1, x), fn2: (x) => smoothstep(0, 1, x), xmin: -0.3, xmax: 1.3 },
    { title: 'wrapRadians(x) / cardinalFromAngle', fn: (x) => wrapRadians(x) / (2 * Math.PI), xmin: -8, xmax: 8 },
  ];
  const cols = 2, rows = 2, pw = canvas.width / cols, ph = canvas.height / rows;
  panels.forEach((panel, i) => {
    const ox = (i % cols) * pw, oy = Math.floor(i / cols) * ph;
    ctx.strokeStyle = '#2c4a60';
    ctx.strokeRect(ox + 4, oy + 4, pw - 8, ph - 8);
    ctx.fillStyle = '#9fd0ff';
    ctx.font = '12px monospace';
    ctx.fillText(panel.title, ox + 10, oy + 18);
    const plot = (fn, color) => {
      ctx.strokeStyle = color;
      ctx.beginPath();
      const samples = 200;
      for (let s = 0; s <= samples; s += 1) {
        const x = panel.xmin + ((panel.xmax - panel.xmin) * s) / samples;
        const y = fn(x);
        const px = ox + 10 + ((x - panel.xmin) / (panel.xmax - panel.xmin)) * (pw - 20);
        const py = oy + ph - 20 - clamp(y, -0.1, 1.1) * (ph - 50);
        if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
    };
    plot(panel.fn, '#55ff99');
    if (panel.fn2) plot(panel.fn2, '#ffcc33');
  });
  const compass = [0, 0.4, 0.9, 1.6, 2.2, 3.0, 4.2, 5.5].map((a) => `${a.toFixed(2)}rad -> ${cardinalFromAngle(a)}`).join('  ');
  const deg45rad = wrapRadians((45 * Math.PI) / 180);
  stats.textContent = `(45deg in radians via wrapRadians-equivalent math)=${deg45rad.toFixed(4)}`;
  specOut.textContent = `math.clamp / fract / lerp / smoothstep / wrapRadians (as normalizeAngle) / cardinalFromAngle\nSampled directly, plotted as curves (green = primary, yellow = secondary).\n\ncardinalFromAngle samples:\n${compass}`;
  return { deg45rad, compass };
}

// ------------------------------------------------------------------ PRNG
function drawPrng() {
  resize(640, 300);
  const seed = Number($('prngSeed').value) || 0;
  const samples = Number($('prngSamples').value);
  const rng = createRandom(seed);
  const buckets = new Array(40).fill(0);
  const draws = new Float64Array(samples);
  for (let i = 0; i < samples; i += 1) {
    const v = rng();
    draws[i] = v;
    buckets[Math.min(39, Math.floor(v * 40))] += 1;
  }
  ctx.fillStyle = '#060d14';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const maxBucket = Math.max(...buckets);
  const bw = canvas.width / buckets.length;
  ctx.fillStyle = '#55aaff';
  buckets.forEach((count, i) => {
    const h = (count / maxBucket) * 220;
    ctx.fillRect(i * bw + 1, 260 - h, bw - 2, h);
  });
  // scatter of consecutive pairs (serial correlation check) below histogram
  ctx.fillStyle = '#ffcc3388';
  for (let i = 0; i < Math.min(samples - 1, 2000); i += 1) {
    const x = draws[i] * 60 + 580;
    const y = draws[i + 1] * 60 + 10;
    ctx.fillRect(x, y, 2, 2);
  }
  let mean = 0;
  for (let i = 0; i < samples; i += 1) mean += draws[i];
  mean /= samples;
  stats.textContent = `createRandom(${seed})  n=${samples}  mean=${mean.toFixed(4)} (expect ~0.5)`;
  specOut.textContent = `prng.createRandom(seed) -> () => number in [0,1)\nHistogram of ${samples} draws across 40 buckets (uniform expected).\nTop-right: scatter of (draw[i], draw[i+1]) for first 2000 pairs (no visible banding expected).`;
  return { seed, samples, mean, buckets };
}

// ------------------------------------------------------------------ Position
function drawPosition() {
  resize(640, 420);
  ctx.fillStyle = '#060d14';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const worldTilesWide = 1000;
  const points = [
    [0, 0], [500, 0], [999, 0], [1200, 300], [-200, -600], [500, 500], [500, -500],
  ];
  const rows = points.map(([x, y]) => {
    const gps = toGps(worldTilesWide, x, y);
    const wrappedX = wrapWorldCoordinate(worldTilesWide, x);
    return { x, y, wrappedX, gps };
  });
  ctx.strokeStyle = '#2c4a60';
  ctx.strokeRect(40, 20, 560, 380);
  const ox = 320, oy = 210, scale = 0.22;
  ctx.strokeStyle = '#1b3a52';
  ctx.beginPath(); ctx.moveTo(40, oy); ctx.lineTo(600, oy);
  ctx.moveTo(ox, 20); ctx.lineTo(ox, 400); ctx.stroke();
  ctx.fillStyle = '#55ff99';
  rows.forEach((r) => {
    const px = ox + r.wrappedX * scale;
    const py = oy - r.y * scale;
    ctx.beginPath(); ctx.arc(px, py, 4, 0, Math.PI * 2); ctx.fill();
  });
  ctx.fillStyle = '#9fd0ff';
  ctx.font = '12px monospace';
  ctx.fillText('wrapWorldCoordinate(1000, x) plotted as green dots (wraps at +/-500)', 50, 410);
  const lonSamples = [-200, -181, -180, 0, 180, 190, 540];
  const lonTable = lonSamples.map((lon) => `wrapLongitude(${lon}) = ${wrapLongitude(lon).toFixed(2)}`).join('\n');
  stats.textContent = `toGps(1000, x, y) + wrapWorldCoordinate + wrapLongitude`;
  specOut.textContent = `position.toGps / wrapWorldCoordinate / wrapLongitude (world width = ${worldTilesWide} tiles)\n\n` +
    rows.map((r) => `(${r.x}, ${r.y}) -> wrappedX=${r.wrappedX.toFixed(1)}  gps=(${r.gps.latitude.toFixed(3)}, ${r.gps.longitude.toFixed(3)})`).join('\n') +
    `\n\n${lonTable}`;
  return { rows, lonSamples };
}

// ------------------------------------------------------------------ Voronoi
function drawVoronoi() {
  resize(420, 420);
  const n = Number($('vorSites').value);
  const seed = Number($('vorSeed').value) || 0;
  const relax = Number($('vorRelax').value);
  const rng = createRandom(seed);
  const bounds = { minX: 0, minY: 0, maxX: 400, maxY: 400 };
  let sites = Array.from({ length: n }, () => ({ x: rng() * 400, y: rng() * 400 }));
  if (relax > 0) sites = relaxVoronoiSites(sites, bounds, relax);
  const cells = voronoiCells(sites, bounds);
  ctx.fillStyle = '#060d14';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.translate(10, 10);
  let totalArea = 0;
  cells.forEach((cell, i) => {
    if (cell.polygon.length === 0) return;
    totalArea += cell.area;
    const hue = (i * 47) % 360;
    ctx.fillStyle = `hsl(${hue}, 55%, 35%)`;
    ctx.strokeStyle = '#0f1a24';
    ctx.beginPath();
    cell.polygon.forEach((p, idx) => {
      if (idx === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  });
  ctx.fillStyle = '#fff';
  cells.forEach((cell) => {
    ctx.beginPath(); ctx.arc(cell.site.x, cell.site.y, 2.5, 0, Math.PI * 2); ctx.fill();
  });
  ctx.translate(-10, -10);
  const emptyCount = cells.filter((c) => c.polygon.length === 0).length;
  stats.textContent = `voronoiCells  sites=${n}  relax=${relax}  total area=${totalArea.toFixed(0)}/${400 * 400}`;
  specOut.textContent = `voronoi.voronoiCells(sites, bounds) over a 400x400 window\n${relax > 0 ? `relaxVoronoiSites(sites, bounds, ${relax}) applied before cell computation\n` : ''}sites=${n}  empty cells=${emptyCount}  sum(cell.area)=${totalArea.toFixed(1)} (window area ${400 * 400})`;
  return { n, seed, relax, totalArea, emptyCount };
}

const RENDERERS = { noise: drawNoise, hash: drawHash, math: drawMath, prng: drawPrng, position: drawPosition, voronoi: drawVoronoi };

let lastResult = null;
function render() {
  const view = $('viewSel').value;
  showGroups(view);
  lastResult = RENDERERS[view]();
}

['viewSel', 'noiseFn', 'noiseSeed', 'noiseScale', 'noiseOctaves', 'hashGrid',
  'prngSeed', 'prngSamples', 'vorSites', 'vorSeed', 'vorRelax'].forEach((id) => {
  $(id).addEventListener('input', render);
  $(id).addEventListener('change', render);
});
$('hashLabels').addEventListener('change', render);
$('hashRun').addEventListener('click', render);
$('noiseRandomize').addEventListener('click', () => { $('noiseSeed').value = Math.floor(Math.random() * 1e6); render(); });
$('prngRandomize').addEventListener('click', () => { $('prngSeed').value = Math.floor(Math.random() * 1e6); render(); });
$('vorRandomize').addEventListener('click', () => { $('vorSeed').value = Math.floor(Math.random() * 1e6); render(); });

const outs = { noiseScale: 'noiseScaleOut', noiseOctaves: 'noiseOctavesOut', hashGrid: 'hashGridOut', prngSamples: 'prngSamplesOut', vorSites: 'vorSitesOut', vorRelax: 'vorRelaxOut' };
Object.entries(outs).forEach(([input, out]) => {
  const sync = () => { $(out).textContent = $(input).value; };
  $(input).addEventListener('input', sync);
  sync();
});

render();

window.demo = {
  setView: (v) => { $('viewSel').value = v; render(); },
  getResult: () => lastResult,
  canvas,
};
