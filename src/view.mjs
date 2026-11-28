import { overviewOf, viewWindow } from './maze.mjs';
import { clipWallLine, wallFootprint } from './wall-mesh.mjs';

const tile = 180;
const extent = tile * 3;
const rim = 19;
const ink = [75, 77, 79];
const moon = [207, 214, 216];
const directions = {
  up: ([x, y]) => [x, y, x + 1, y],
  right: ([x, y]) => [x + 1, y, x + 1, y + 1],
  down: ([x, y]) => [x, y + 1, x + 1, y + 1],
  left: ([x, y]) => [x, y, x, y + 1],
};

const ease = (amount) => amount * amount * (3 - 2 * amount);
const lerp = (a, b, amount) => a + (b - a) * amount;
const color = (a, b, amount, offset = 0) =>
  'rgb(' + a.map((value, index) => Math.round(lerp(value, b[index], amount) + offset)).join(' ') + ')';

function scene(board, run) {
  const { origin, rows } = viewWindow(board, run);
  const cells = new Map();
  const walls = new Map();
  for (const cell of rows.flat()) {
    if (!cell) continue;
    cells.set(cell.at.join(','), cell);
    for (const [direction, edge] of Object.entries(directions)) {
      const line = edge(cell.at);
      walls.set(line.join(','), { line, closed: !cell.exits.includes(direction) });
    }
  }
  const available = rows[1][1].exits;
  const tracks = [[0, 1, 'up'], [1, 2, 'right'], [2, 1, 'down'], [1, 0, 'left']]
    .flatMap(([row, column, direction]) => {
      const cell = rows[row][column];
      return cell && available.includes(direction) && run.stepsLeft > 0
        ? [{ at: cell.at, shifts: [cell.shift.open, cell.shift.close] }] : [];
    });
  return { origin, phase: run.phase === 'past' ? 1 : 0, cells, walls, tracks };
}

function grainTexture(ctx) {
  const grain = document.createElement('canvas');
  grain.width = grain.height = 176;
  const grainCtx = grain.getContext('2d');
  const image = grainCtx.createImageData(grain.width, grain.height);
  let seed = 17;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  for (let index = 0; index < image.data.length; index += 4) {
    const light = random() > 0.53;
    image.data[index] = image.data[index + 1] = image.data[index + 2] = light ? 242 : 18;
    image.data[index + 3] = 4 + Math.floor(random() ** 1.5 * 13);
  }
  grainCtx.putImageData(image, 0, 0);
  grainCtx.lineWidth = 0.65;
  for (let index = 0; index < 195; index++) {
    const x = random() * grain.width;
    const y = random() * grain.height;
    grainCtx.strokeStyle = random() > 0.55 ? 'rgb(243 242 237 / .08)' : 'rgb(25 29 32 / .07)';
    grainCtx.beginPath();
    grainCtx.moveTo(x, y);
    grainCtx.lineTo(x + random() * 2.4, y + 0.6 + random());
    grainCtx.stroke();
  }
  return ctx.createPattern(grain, 'repeat');
}

function drawWallMesh(ctx, mesh, height, moonlight) {
  const dx = -3 * height;
  const dy = -10 * height;
  const side = color([76, 79, 81], [127, 135, 137], moonlight);
  const cut = color([56, 58, 60], [106, 114, 118], moonlight);
  const rim = color([145, 147, 148], [196, 202, 201], moonlight);

  const base = new Path2D();
  const cap = new Path2D();
  for (const [left, top, right, bottom] of mesh.boxes) {
    base.rect(left, top, right - left, bottom - top);
    cap.rect(left + dx, top + dy, right - left, bottom - top);
  }

  function project(edges) {
    const face = new Path2D();
    for (const [x, y, a, b] of edges) {
      face.moveTo(x + dx, y + dy);
      face.lineTo(a + dx, b + dy);
      face.lineTo(a, b);
      face.lineTo(x, y);
      face.closePath();
    }
    return face;
  }

  ctx.save();
  ctx.globalAlpha = height;
  ctx.shadowColor = 'rgb(18 23 25 / .38)';
  ctx.shadowBlur = 6 * height;
  ctx.shadowOffsetX = 4 * height;
  ctx.shadowOffsetY = 6 * height;
  ctx.fillStyle = cut;
  ctx.fill(base);
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = side;
  ctx.fill(project(mesh.sides.right));
  ctx.fillStyle = cut;
  ctx.fill(project(mesh.sides.bottom));

  const [left, top, right, bottom] = mesh.bounds;
  const light = ctx.createLinearGradient(left + dx, top + dy, right + dx, bottom + dy);
  light.addColorStop(0, color([129, 130, 130], [185, 191, 190], moonlight));
  light.addColorStop(1, color([108, 111, 111], [159, 166, 167], moonlight));
  ctx.fillStyle = light;
  ctx.fill(cap);

  ctx.strokeStyle = rim;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  for (const [x, y, a, b] of [...mesh.sides.top, ...mesh.sides.left]) {
    ctx.moveTo(x + dx, y + dy);
    ctx.lineTo(a + dx, b + dy);
  }
  ctx.stroke();
  ctx.restore();
}

function drawWalls(ctx, previous, next, transition, moonlight, bounds) {
  const layers = new Map();
  for (const key of new Set([...previous.keys(), ...next.keys()])) {
    const prior = previous.get(key) ?? next.get(key);
    const after = next.get(key) ?? prior;
    const height = lerp(Number(prior.closed), Number(after.closed), transition);
    if (height < 0.002) continue;
    const line = clipWallLine(after.line, bounds);
    if (!line) continue;
    if (!layers.has(height)) layers.set(height, []);
    layers.get(height).push(line);
  }
  for (const [height, lines] of [...layers].sort(([a], [b]) => a - b)) {
    drawWallMesh(ctx, wallFootprint(lines, tile), height, moonlight);
  }
}

function gateCenter([a, b]) {
  return a.map((value, index) => (value + b[index] + 1) * tile / 2);
}

function tileCenter(at) {
  return at.map((value) => (value + 0.5) * tile);
}

function groove(ctx, [x, y], [a, b], moonlight, pressure = false) {
  ctx.save();
  ctx.lineCap = 'round';
  const line = (offset) => {
    ctx.beginPath();
    ctx.moveTo(x, y + offset);
    ctx.lineTo(a, b + offset);
    ctx.stroke();
  };
  ctx.lineWidth = pressure ? 4 : 2.5;
  ctx.strokeStyle = color([63, 66, 68], [174, 187, 191], moonlight);
  line(0);
  ctx.lineWidth = 1;
  ctx.strokeStyle = color([100, 106, 109], [230, 236, 236], moonlight);
  line(1.7);
  ctx.restore();
}

function drawTracks(ctx, scene, moonlight) {
  const pads = new Map();
  for (const { at, shifts } of scene.tracks) {
    const key = at.join(',');
    const tileMid = tileCenter(at);
    const center = scene.cells.get(key)?.plate ? tileMid : [tileMid[0] - 29, tileMid[1] + 29];
    for (const passage of shifts) {
      const [x, y] = gateCenter(passage);
      groove(ctx, center, [x, y], moonlight);
      const flat = passage[0][0] === passage[1][0];
      const half = tile * 0.34;
      groove(ctx, [x - (flat ? half : 0), y - (flat ? 0 : half)],
        [x + (flat ? half : 0), y + (flat ? 0 : half)], moonlight);
    }
    pads.set(key, center);
  }
  for (const cell of scene.cells.values()) {
    if (!cell.plate) continue;
    const center = tileCenter(cell.at);
    groove(ctx, center, gateCenter(cell.plate.passage), moonlight, true);
    pads.delete(cell.at.join(','));
    const [x, y] = center;
    ctx.fillStyle = color([56, 62, 65], [172, 185, 189], moonlight);
    ctx.fillRect(x - 31, y - 31, 62, 62);
    ctx.fillStyle = color([84, 91, 94], [212, 221, 222], moonlight);
    ctx.fillRect(x - 26, y - 26, 52, 52);
    ctx.strokeStyle = color([105, 112, 116], [238, 243, 243], moonlight);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - 30, y + 31);
    ctx.lineTo(x + 31, y + 31);
    ctx.lineTo(x + 31, y - 30);
    ctx.stroke();
  }
  ctx.fillStyle = color([68, 73, 75], [187, 198, 201], moonlight);
  for (const [x, y] of pads.values()) ctx.fillRect(x - 9, y - 9, 18, 18);
}

function drawStars(ctx, origin, progress, still) {
  if (progress === null) return;
  const [x, y] = tileCenter(origin);
  ctx.save();
  ctx.globalAlpha = still ? 0.94 : Math.min(1, (1 - progress) * 2.4);
  ctx.fillStyle = '#e5be66';
  ctx.strokeStyle = '#f9dc95';
  ctx.lineWidth = 0.9;
  for (let i = 0; i < 5; i++) {
    const angle = i * Math.PI * 2 / 5 + (still ? 0 : progress * Math.PI * 1.4);
    const px = x + Math.cos(angle) * 46;
    const py = y - 37 + Math.sin(angle) * 15;
    const radius = i % 2 === 0 ? 7 : 5;
    ctx.beginPath();
    ctx.moveTo(px, py - radius);
    ctx.lineTo(px + 2, py - 2);
    ctx.lineTo(px + radius, py);
    ctx.lineTo(px + 2, py + 2);
    ctx.lineTo(px, py + radius);
    ctx.lineTo(px - 2, py + 2);
    ctx.lineTo(px - radius, py);
    ctx.lineTo(px - 2, py - 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function buildCloud(seed) {
  const sheet = document.createElement('canvas');
  const size = 192;
  sheet.width = sheet.height = size;
  const ctx = sheet.getContext('2d');
  const pixels = ctx.createImageData(size, size);
  const lattice = Float32Array.from({ length: 96 * 96 }, () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  });
  function noise(x, y) {
    const i = Math.floor(x);
    const j = Math.floor(y);
    const sx = ease(x - i);
    const sy = ease(y - j);
    const index = j * 96 + i;
    return lerp(lerp(lattice[index], lattice[index + 1], sx),
      lerp(lattice[index + 96], lattice[index + 97], sx), sy);
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const wind = noise(3.2 + u * 3.4, 7.1 + v * 3.4);
      const bx = 12 + u * 4.9 + wind * 1.5;
      const by = 13 + v * 7.1 + wind * 2.4;
      const broad = noise(bx, by);
      const curls = noise(bx * 1.65, by * 1.7);
      const mist = noise(bx * 2.9, by * 2.8);
      const fibers = noise(bx * 4, by * 4);
      const density = Math.max(0, Math.min(1, broad * 0.57 + curls * 0.28 + mist * 0.11 + fibers * 0.04));
      const shade = Math.round(131 + density * 110);
      const i = (y * size + x) * 4;
      pixels.data[i] = shade;
      pixels.data[i + 1] = shade + 8;
      pixels.data[i + 2] = shade + 11;
      pixels.data[i + 3] = Math.round(179 + 71 * density);
    }
  }
  ctx.putImageData(pixels, 0, 0);
  return sheet;
}

function drawOverview(ctx, shot, clouds, texture, seconds) {
  const paper = ctx.createLinearGradient(0, 0, extent, extent);
  paper.addColorStop(0, '#c2cdd0');
  paper.addColorStop(1, '#889c9f');
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, extent, extent);
  const inset = rim;
  const pitch = (extent - inset * 2) / shot.size;

  ctx.save();
  ctx.translate(inset, inset);
  ctx.strokeStyle = '#748689';
  ctx.lineWidth = 1;
  for (const cell of shot.cells) {
    const [x, y] = cell.at.map((value) => value * pitch);
    ctx.strokeRect(x, y, pitch, pitch);
  }
  ctx.beginPath();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#485e63';
  for (const cell of shot.cells) {
    for (const direction of cell.barriers) {
      const [a, b, c, d] = directions[direction](cell.at);
      ctx.moveTo(a * pitch, b * pitch);
      ctx.lineTo(c * pitch, d * pitch);
    }
  }
  ctx.stroke();

  const [x, y] = shot.player.map((value) => (value + 0.5) * pitch);
  const edge = pitch * 0.28;
  ctx.fillStyle = '#465b5e';
  ctx.fillRect(x - edge / 2, y - edge / 2, edge, edge);
  ctx.fillStyle = '#e3ecea';
  ctx.fillRect(x + 1, y - edge * 0.25, edge * 0.20, edge * 0.20);
  ctx.restore();

  ctx.save();
  ctx.imageSmoothingQuality = 'high';
  const flow = Math.sin(seconds / 5) * 19;
  const rise = Math.sin(seconds / 8) * 11;
  ctx.drawImage(clouds[0], -38 + flow, -35 - rise, 615, 612);
  ctx.globalAlpha = 0.43;
  ctx.drawImage(clouds[1], -40 - flow * 0.7, -38 + rise, 631, 617);
  ctx.globalAlpha = 0.28;
  const shade = ctx.createRadialGradient(extent * 0.42, extent * 0.35, 82, extent * 0.5, extent * 0.52, 365);
  shade.addColorStop(0, 'rgb(242 246 244 / .35)');
  shade.addColorStop(1, '#455a60');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, extent, extent);
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = texture;
  ctx.fillRect(0, 0, extent, extent);
  ctx.restore();

  if (shot.pickup) {
    const [tx, ty] = shot.pickup.at.map((value) => inset + (value + 0.5) * pitch);
    ctx.font = '650 ' + Math.max(19, pitch * 0.48) + 'px Bahnschrift, "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#dce6e5';
    ctx.fillText(shot.pickup.value, tx + 0.9, ty + 1.1);
    ctx.fillStyle = '#263639';
    ctx.fillText(shot.pickup.value, tx, ty);
  }
}

function drawTrace(ctx, [x, y], opacity) {
  if (opacity < 0.002) return;
  ctx.save();
  ctx.translate((x + 0.5) * tile - 23, (y + 0.5) * tile - 23);
  ctx.globalAlpha = opacity;
  ctx.fillStyle = '#b7bfc0';
  ctx.fillRect(0, 0, 46, 46);
  ctx.fillStyle = '#929ea1';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(46, 0);
  ctx.lineTo(39, 7);
  ctx.lineTo(7, 7);
  ctx.lineTo(7, 39);
  ctx.lineTo(0, 46);
  ctx.fill();
  ctx.fillStyle = '#e0e5e5';
  ctx.beginPath();
  ctx.moveTo(0, 46);
  ctx.lineTo(46, 46);
  ctx.lineTo(46, 0);
  ctx.lineTo(39, 7);
  ctx.lineTo(39, 39);
  ctx.lineTo(7, 39);
  ctx.fill();
  ctx.restore();
}

function drawPlayer(ctx, from, to, pace, time, moonlight, reward, bump) {
  const [dx, dy] = to.map((value, index) => value - from[index]);
  const stride = dx || dy ? Math.sin(Math.PI * pace) : 0;
  const rebound = reward ? Math.sin(Math.PI * time) * 0.65 : 0;
  const recoil = bump ? Math.sin(time * Math.PI * 1.25) * (1 - time) : 0;
  const swing = stride + rebound;
  const x = (lerp(from[0], to[0], pace) + 0.5) * tile + (bump?.[0] ?? 0) * recoil * 99;
  const y = (lerp(from[1], to[1], pace) + 0.5) * tile + (bump?.[1] ?? 0) * recoil * 99;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgb(17 24 27 / .34)';
  ctx.shadowColor = 'rgb(17 24 27 / .4)';
  ctx.shadowBlur = 6;
  ctx.fillRect(-20, -17, 44, 44);
  ctx.shadowColor = 'transparent';
  ctx.translate(0, -swing * 13);
  ctx.rotate(stride * (dx || dy) * 0.17 - rebound * 0.16 + recoil * (bump?.[0] ?? 0.4) * 0.34);
  ctx.scale(1 - swing * 0.09 + recoil * 0.17, 1 + swing * 0.11 - recoil * 0.17);
  ctx.fillStyle = color([160, 166, 167], [47, 53, 54], moonlight);
  ctx.beginPath();
  ctx.roundRect(-21, -18, 46, 46, 2);
  ctx.fill();
  const body = ctx.createLinearGradient(-23, -23, 23, 23);
  body.addColorStop(0, color([231, 233, 229], [89, 95, 96], moonlight));
  body.addColorStop(1, color([200, 206, 206], [63, 70, 72], moonlight));
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.roundRect(-23, -23, 46, 46, 2);
  ctx.fill();
  ctx.strokeStyle = color([246, 246, 242], [108, 116, 118], moonlight);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-22, 20);
  ctx.lineTo(-22, -22);
  ctx.lineTo(20, -22);
  ctx.stroke();

  const eyeX = dx === 0 ? 1 : dx * 8;
  const eyeY = dy === 0 ? -5 : dy * 7 - 3;
  const eyeHeight = time > 0.78 && time < 0.89 ? 2 : 8;
  ctx.fillStyle = color([182, 189, 191], [47, 54, 57], moonlight);
  ctx.fillRect(eyeX - 5, eyeY - 3, 11, eyeHeight + 1);
  ctx.fillStyle = moonlight > 0.67 ? '#d8e0e0' : '#303a3e';
  ctx.fillRect(eyeX - 5, eyeY - 4, 10, eyeHeight);
  ctx.restore();
}

function paint(ctx, texture, previous, next, time, { reward = false, bump = null, stars = null, still = false } = {}) {
  const transition = ease(time);
  const motion = ease(Math.min(1, time * 1.34));
  const darkToLight = lerp(previous.phase, next.phase, transition);
  const viewport = next.origin.map((value, i) => lerp(previous.origin[i], value, transition));
  const [left, top] = viewport.map((coordinate) => coordinate - 1);
  const bounds = [left, top, left + 3, top + 3];
  // Leave room for the raised cap and the cast shadow outside the floor.
  const scale = (extent - 2 * rim) / extent;
  ctx.fillStyle = '#353c3e';
  ctx.fillRect(0, 0, extent, extent);
  ctx.save();
  ctx.translate(rim, rim);
  ctx.scale(scale, scale);
  ctx.translate(-left * tile, -top * tile);

  ctx.save();
  ctx.beginPath();
  ctx.rect(left * tile, top * tile, extent, extent);
  ctx.clip();
  const oldCells = time === 1 ? next.cells : previous.cells;
  const cells = new Set([...oldCells.keys(), ...next.cells.keys()]);
  for (const key of cells) {
    const oldCell = oldCells.get(key);
    const newCell = next.cells.get(key);
    const at = (newCell ?? oldCell).at;
    const [x, y] = at.map((coordinate) => coordinate * tile);
    const offset = -(at[0] + at[1]) * 0.55;
    const light = ctx.createLinearGradient(x, y, x + tile * 0.68, y + tile);
    light.addColorStop(0, color(ink, moon, darkToLight, offset + 6));
    light.addColorStop(1, color(ink, moon, darkToLight, offset - 3));
    ctx.fillStyle = light;
    ctx.fillRect(x, y, tile + 0.6, tile + 0.6);
    ctx.strokeStyle = color(ink, moon, darkToLight, -8);
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, tile - 1, tile - 1);
    ctx.strokeStyle = color(ink, moon, darkToLight, offset + 11);
    ctx.beginPath();
    ctx.moveTo(x + 1.5, y + tile - 2);
    ctx.lineTo(x + 1.5, y + 1.5);
    ctx.lineTo(x + tile - 2, y + 1.5);
    ctx.stroke();
    ctx.fillStyle = texture;
    ctx.fillRect(x, y, tile, tile);

  }
  const engraving = time >= 0.5 ? next : previous;
  drawTracks(ctx, engraving, darkToLight);
  for (const key of cells) {
    const oldCell = oldCells.get(key);
    const newCell = next.cells.get(key);
    const at = (newCell ?? oldCell).at;
    const [x, y] = at.map((coordinate) => coordinate * tile);
    const pickup = newCell?.pickup ?? oldCell?.pickup;
    if (pickup != null) {
      const opacity = lerp(Number(oldCell?.pickup != null), Number(newCell?.pickup != null), transition);
      ctx.globalAlpha = opacity;
      ctx.font = '600 44px Bahnschrift, "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = color([51, 56, 58], [228, 234, 234], darkToLight);
      ctx.fillText(pickup, x + tile / 2 + 1, y + tile / 2 + 3.5);
      ctx.fillStyle = color([157, 164, 166], [105, 119, 124], darkToLight);
      ctx.fillText(pickup, x + tile / 2, y + tile / 2 + 2);
      ctx.globalAlpha = 1;
    }
    const trace = lerp(Number(oldCell?.occupant === 'trace'), Number(newCell?.occupant === 'trace'), transition);
    drawTrace(ctx, at, trace);
  }
  ctx.restore();
  const oldWalls = time === 1 ? next.walls : previous.walls;
  drawWalls(ctx, oldWalls, next.walls, transition, darkToLight, bounds);
  drawPlayer(ctx, previous.origin, next.origin, motion, time, darkToLight, reward, bump);
  drawStars(ctx, next.origin, stars, still);
  ctx.restore();
}

export function createRenderer(canvas, board) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const grain = grainTexture(ctx);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let previous;
  let pending = 0;
  let starStart = -1000;
  let clouds;

  return (run, { instant = false, reward = false, bump = null, gold = false, map = false, reset = false } = {}) => {
    cancelAnimationFrame(pending);
    if (map) {
      clouds ??= [buildCloud(14379), buildCloud(63029)];
      const shot = overviewOf(board, run);
      const began = performance.now();
      const drift = (now) => {
        drawOverview(ctx, shot, clouds, grain, (now - began) / 1000);
        if (!motion.matches) pending = requestAnimationFrame(drift);
      };
      drift(began);
      return;
    }
    const next = scene(board, run);
    const from = previous ?? next;
    previous = next;
    const began = performance.now();
    if (reset) starStart = -1000;
    if (gold) starStart = began;
    const still = motion.matches;
    const duration = instant || still ? 0 : bump ? 260 : reward ? 420 : 270;
    const tick = (now) => {
      const time = duration === 0 ? 1 : Math.min(1, (now - began) / duration);
      const glint = (now - starStart) / 880;
      const stars = glint >= 0 && glint < 1 ? glint : null;
      paint(ctx, grain, from, next, time, { reward, bump, stars, still });
      if (time < 1 || stars !== null) pending = requestAnimationFrame(tick);
    };
    tick(began);
  };
}
