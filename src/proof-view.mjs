import { locationOf, printClues, sameClues } from './print.mjs';

const extent = 540;
const frame = 17;
const gutter = 65;
const start = frame + gutter;
const boardSpan = extent - frame - start;
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const tone = (charcoal, moon, t) =>
  'rgb(' + charcoal.map((value, i) => Math.round(lerp(value, moon[i], t))).join(' ') + ')';
const type = (fontSize, weight = 530) => weight + ' ' + fontSize + 'px Bahnschrift, "Segoe UI", "Microsoft YaHei UI", "PingFang SC", sans-serif';
const signed = (value) => value === 0 ? '0' : value > 0 ? '+' + value : '−' + Math.abs(value);

function area(ctx, x, y, w, h) {
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
}

function paperGrain(ctx) {
  const surface = document.createElement('canvas');
  surface.width = surface.height = 148;
  const g = surface.getContext('2d');
  const data = g.createImageData(148, 148);
  let seed = 7721;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < data.data.length; i += 4) {
    const pigment = rand() > 0.49 ? 232 : 21;
    data.data[i] = data.data[i + 1] = data.data[i + 2] = pigment;
    data.data[i + 3] = 4 + Math.floor(rand() ** 2 * 16);
  }
  g.putImageData(data, 0, 0);
  g.lineWidth = 0.65;
  for (let i = 0; i < 146; i++) {
    const x = rand() * 148;
    const y = rand() * 148;
    g.strokeStyle = rand() > 0.5 ? '#eef2ee19' : '#36414516';
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + rand() * 2.3, y + rand() * 1.6);
    g.stroke();
  }
  return ctx.createPattern(surface, 'repeat');
}

function viewFor(scene) {
  if (scene.full) return { left: 0, top: 0, count: scene.order.size };
  const [x, y] = locationOf(scene.order, scene.run.at);
  return { left: x - 1, top: y - 1, count: 3 };
}

function impression(ctx, x, y, pitch, mark, t, inkLight) {
  if (!mark || t <= 0) return;
  const pad = pitch * .105;
  const w = pitch - pad * 2;
  ctx.save();
  ctx.globalAlpha = t;
  ctx.fillStyle = mark > 0 ? tone([49, 58, 61], [72, 84, 88], inkLight)
    : tone([91, 105, 108], [177, 194, 197], inkLight);
  ctx.fillRect(x + pad, y + pad, w, w);
  ctx.strokeStyle = mark > 0 ? tone([82, 101, 105], [97, 112, 116], inkLight)
    : tone([58, 70, 73], [136, 158, 163], inkLight);
  ctx.lineWidth = 1.65;
  ctx.beginPath();
  ctx.moveTo(x + pad, y + pad + w);
  ctx.lineTo(x + pad, y + pad);
  ctx.lineTo(x + pad + w, y + pad);
  ctx.stroke();
  if (mark < 0) {
    ctx.strokeStyle = tone([130, 147, 150], [232, 239, 237], inkLight);
    ctx.beginPath();
    ctx.moveTo(x + pad, y + pad + w);
    ctx.lineTo(x + pad + w, y + pad + w);
    ctx.lineTo(x + pad + w, y + pad);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPlayer(ctx, center, pitch, direction, face, step, hit, stars, faded) {
  const [x, y] = center;
  const edge = pitch * .25;
  const wave = hit ? Math.sin(step * Math.PI * 1.28) * (1 - step) : 0;
  const hop = direction ? Math.sin(step * Math.PI) : 0;
  const [dx, dy] = hit ?? direction ?? [0, 0];
  ctx.save();
  ctx.globalAlpha = faded ? .68 : 1;
  ctx.translate(x + dx * wave * pitch * .53, y + dy * wave * pitch * .53 - hop * pitch * .085);
  ctx.rotate((dx || dy) * hop * .155 + dx * wave * .42);
  ctx.scale(1 - hop * .08 + wave * .18, 1 + hop * .08 - wave * .18);
  ctx.shadowColor = '#15212583';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = face > 0 ? '#9dadb0' : '#354247';
  ctx.fillRect(-edge / 2 + 2, -edge / 2 + 4, edge, edge);
  ctx.shadowColor = 'transparent';
  const finish = ctx.createLinearGradient(-edge / 2, -edge / 2, edge / 2, edge / 2);
  finish.addColorStop(0, face > 0 ? '#e8eeea' : '#63757a');
  finish.addColorStop(1, face > 0 ? '#bfcfce' : '#435457');
  ctx.fillStyle = finish;
  ctx.fillRect(-edge / 2, -edge / 2, edge, edge);
  ctx.fillStyle = face > 0 ? '#354549' : '#e5eeec';
  ctx.fillRect(dx * edge * .15 - edge * .10, -edge * .18 + dy * edge * .12, edge * .20,
    step > .76 && step < .86 ? edge * .06 : edge * .16);
  ctx.restore();

  if (stars === null) return;
  ctx.save();
  ctx.fillStyle = '#efc46d';
  ctx.globalAlpha = Math.min(1, (1 - stars) * 2.6);
  for (let i = 0; i < 5; i++) {
    const turn = i * Math.PI * 2 / 5 + stars * 4.4;
    const sx = x + Math.cos(turn) * pitch * .25;
    const sy = y - pitch * .23 + Math.sin(turn) * pitch * .095;
    const r = i % 2 ? 4 : 6;
    ctx.beginPath();
    ctx.moveTo(sx, sy - r);
    ctx.lineTo(sx + 2, sy - 2);
    ctx.lineTo(sx + r, sy);
    ctx.lineTo(sx + 2, sy + 2);
    ctx.lineTo(sx, sy + r);
    ctx.lineTo(sx - 2, sy + 2);
    ctx.lineTo(sx - r, sy);
    ctx.lineTo(sx - 2, sy - 2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawMargin(ctx, order, run, projection, light, labels) {
  const lines = printClues(order.size, run.marks);
  ctx.fillStyle = tone([63, 76, 80], [181, 200, 203], light);
  ctx.fillRect(frame, frame, gutter - 3, gutter - 3);
  ctx.fillRect(start, frame, boardSpan, gutter - 3);
  ctx.fillRect(frame, start, gutter - 3, boardSpan);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = type(10, 600);
  ctx.fillStyle = tone([199, 214, 214], [64, 86, 90], light);
  ctx.fillText(labels.columns, frame + (gutter - 3) / 2, frame + 23);
  ctx.fillText(labels.rows, frame + (gutter - 3) / 2, frame + 42);
  ctx.font = type(projection.pitch >= 115 ? 21 : 16, 600);

  for (const axis of ['rows', 'columns']) {
    const row = axis === 'rows';
    for (let i = 0; i < order.size; i++) {
      const offset = (i + .5 - (row ? projection.top : projection.left)) * projection.pitch;
      if (offset < 8 || offset > boardSpan - 8) continue;
      const x = row ? frame + (gutter - 3) / 2 : start + offset;
      const y = row ? start + offset : frame + (gutter - 3) / 2;
      const match = sameClues(order[axis][i], lines[axis][i]);
      const clue = order[axis][i].map(signed).join('  ') || '—';
      ctx.fillStyle = tone([225, 234, 232], [48, 67, 71], light);
      ctx.fillText(clue, x, y - 1, row ? gutter - 10 : projection.pitch - 8);
      if (match && order[axis][i].length) {
        ctx.fillStyle = tone([133, 164, 164], [99, 132, 133], light);
        ctx.fillRect(x - 10, y + 13, 20, 2);
      }
    }
  }
}

function paint(ctx, grain, before, after, dt, { bump, direction, stars, labels }) {
  const transition = ease(dt);
  const light = lerp(before.run.face < 0 ? 1 : 0, after.run.face < 0 ? 1 : 0, transition);
  const rawView = viewFor(after);
  const priorView = viewFor(before);
  const left = lerp(priorView.left, rawView.left, transition);
  const top = lerp(priorView.top, rawView.top, transition);
  const pitch = boardSpan / lerp(priorView.count, rawView.count, transition);
  const order = after.order;
  const run = after.run;
  ctx.fillStyle = tone([49, 59, 63], [150, 173, 177], light);
  ctx.fillRect(0, 0, extent, extent);
  ctx.fillStyle = tone([54, 65, 69], [164, 183, 187], light);
  ctx.fillRect(start, start, boardSpan, boardSpan);

  ctx.save();
  area(ctx, start, start, boardSpan, boardSpan);
  for (let i = 0; i < order.values.length; i++) {
    const [column, row] = locationOf(order, i);
    const x = start + (column - left) * pitch;
    const y = start + (row - top) * pitch;
    if (x >= extent - frame || y >= extent - frame || x + pitch <= start || y + pitch <= start) continue;
    const sheet = ctx.createLinearGradient(x, y, x + pitch * .78, y + pitch);
    sheet.addColorStop(0, tone([89, 102, 106], [221, 230, 226], light));
    sheet.addColorStop(1, tone([73, 86, 91], [201, 215, 216], light));
    ctx.fillStyle = sheet;
    ctx.fillRect(x, y, pitch + .3, pitch + .3);
    ctx.strokeStyle = tone([63, 76, 80], [170, 190, 193], light);
    ctx.lineWidth = 1;
    ctx.strokeRect(x + .5, y + .5, pitch - 1, pitch - 1);
    const mark = run.marks[i];
    const oldMark = before.run.marks[i];
    const strength = mark === oldMark ? 1
      : mark ? Math.max(0, (transition - .35) / .65) : 1 - transition;
    impression(ctx, x, y, pitch, mark || oldMark, strength, light);
    ctx.fillStyle = grain;
    ctx.fillRect(x, y, pitch, pitch);

    if (i === order.to) {
      const inset = pitch * .14;
      ctx.strokeStyle = run.marks[i] > 0 ? '#aec2c3' : tone([166, 188, 190], [82, 110, 117], light);
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + inset, y + inset, pitch - 2 * inset, pitch - 2 * inset);
      ctx.font = type(Math.max(9, pitch * .078), 600);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = ctx.strokeStyle;
      ctx.fillText(labels.exit, x + inset + 4, y + inset + 4);
    }
    ctx.font = type(pitch * .205, 590);
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = run.marks[i] > 0 ? '#deebe9'
      : tone([226, 236, 233], [50, 70, 75], light);
    ctx.fillText(run.marks[i] ? signed(run.marks[i]) : order.values[i],
      x + pitch * .84, y + pitch * .85);
  }

  const at = locationOf(order, run.at);
  const from = locationOf(order, before.run.at);
  const walk = ease(Math.min(1, dt * 1.2));
  const center = [
    start + (lerp(from[0], at[0], walk) - left + .5) * pitch,
    start + (lerp(from[1], at[1], walk) - top + .5) * pitch,
  ];
  drawPlayer(ctx, center, pitch, direction, run.face, dt, bump, stars, run.status === 'complete');
  ctx.restore();
  drawMargin(ctx, order, run, { left, top, pitch }, light, labels);
}

export function createPressView(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const grain = paperGrain(ctx);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let last;
  let animation = 0;
  let dazzledAt = -1000;

  return (order, run, { full = false, instant = false, direction = null, bump = null, gold = false, labels } = {}) => {
    cancelAnimationFrame(animation);
    const now = performance.now();
    const next = { order, run, full };
    const before = last?.order === order ? last : next;
    if (last?.order !== order || (instant && !run.history && !full)) dazzledAt = -1000;
    if (gold) dazzledAt = now;
    last = next;
    const duration = reduced.matches || instant ? 0 : run.status === 'complete' ? 440 : bump ? 260 : 260;
    const draw = (stamp) => {
      const t = duration ? Math.min(1, (stamp - now) / duration) : 1;
      const flash = (stamp - dazzledAt) / 900;
      const stars = flash >= 0 && flash < 1 ? reduced.matches ? 0 : flash : null;
      paint(ctx, grain, before, next, t, { bump, direction, stars, labels });
      if (t < 1 || stars !== null) animation = requestAnimationFrame(draw);
    };
    draw(now);
  };
}
