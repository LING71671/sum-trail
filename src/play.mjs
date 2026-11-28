import { compileBoard, coordinates, createRun, directions, flipPhase, placePickup, statusOf, step } from './maze.mjs';
import { choosePickup } from './solver.mjs';
import { createRenderer } from './view.mjs';

const canvas = document.getElementById('maze');
const counter = document.getElementById('steps');
const marks = document.getElementById('marks');
const prompt = document.getElementById('prompt');
const help = document.getElementById('help');
const phaseButton = document.getElementById('phase');
const mapButton = document.getElementById('map');
const restart = document.getElementById('restart');
const skip = document.getElementById('skip');
const score = document.getElementById('score');
const scoreTotal = document.getElementById('score-total');
const moves = [...document.querySelectorAll('[data-direction]')];

let board, layout, run, render;
let showGuide = true;
let onGuideRoute = true;
let message = null;
let mapOpen = false;
let usedMap = false;
let bumps = 0;

function needsMapHint() {
  if (!showGuide || usedMap || run.collected === 0 || !run.pickup) return false;
  const player = coordinates(board, run.frame.cell);
  const target = coordinates(board, run.pickup.cell);
  return player.some((value, i) => Math.abs(value - target[i]) > 1);
}

function updateOverlay() {
  counter.value = String(run.stepsLeft).padStart(2, '0');
  marks.replaceChildren(...Array.from({ length: Math.min(run.stepsLeft, 12) }, () => document.createElement('i')));
  phaseButton.setAttribute('aria-pressed', String(run.phase === 'past'));
  phaseButton.querySelector('span').textContent = run.phase === 'past' ? 'Return to present' : 'Borrow past';
  mapButton.setAttribute('aria-pressed', String(mapOpen));
  canvas.dataset.phase = run.phase;
  canvas.dataset.view = mapOpen ? 'overview' : 'local';
  const status = statusOf(run);
  canvas.dataset.status = status;
  phaseButton.disabled = status === 'lost' || mapOpen;
  moves.forEach((button) => { button.disabled = status === 'lost' || mapOpen; });
  mapButton.disabled = status === 'lost';

  const hint = showGuide && onGuideRoute && run.collected === 0 ? layout.guide?.[run.moves] : null;
  const switchFirst = hint?.phase === 'past' && run.phase !== 'past';
  const mapHint = needsMapHint();
  for (const button of moves) {
    button.dataset.cue = String(!mapOpen && !switchFirst && hint?.direction === button.dataset.direction);
  }
  phaseButton.dataset.cue = String(!mapOpen && switchFirst);
  mapButton.dataset.cue = String(!mapOpen && mapHint);
  skip.hidden = status === 'lost' || run.collected > 0 || !onGuideRoute || !layout.guide?.length;
  skip.textContent = showGuide ? 'Hide hints' : 'Show hints';

  score.hidden = status !== 'lost';
  scoreTotal.value = score.hidden ? '' : String(run.moves).padStart(2, '0');

  if (status === 'lost') {
    prompt.textContent = 'Out of steps';
    help.textContent = 'Press R or select Restart to try again.';
  } else if (mapOpen) {
    prompt.textContent = 'Find the next number';
    help.textContent = 'The number shows through the fog. Release M or Map to return.';
  } else if (switchFirst) {
    prompt.textContent = hint.borrowTitle ?? 'Borrow the past';
    help.textContent = hint.borrowText ?? 'Press Space to see the previous openings.';
  } else if (hint) {
    prompt.textContent = hint.title;
    help.textContent = hint.text;
  } else if (mapHint) {
    prompt.textContent = 'Locate the next number';
    help.textContent = 'Hold M or the Map button to view the whole maze. Release to return.';
  } else if (message !== null) {
    prompt.textContent = '+' + message + ' steps';
    help.textContent = 'Find the next number before your steps run out.';
  } else {
    prompt.textContent = run.phase === 'past' ? 'Past' : 'Present';
    help.textContent = 'Arrow keys move. Space borrows the past. Hold M to locate the target.';
  }
}

function start() {
  run = placePickup(board, createRun(board, layout.start), layout.firstPickup);
  onGuideRoute = true;
  message = null;
  mapOpen = false;
  usedMap = false;
  bumps = 0;
  render(run, { instant: true, reset: true });
  updateOverlay();
}

function doMove(direction) {
  if (!run || mapOpen || statusOf(run) !== 'playing') return;
  const before = run;
  const movement = step(board, run, direction);
  if (!movement.moved) {
    bumps++;
    render(run, { bump: directions[direction], gold: bumps % 5 === 0 });
    return;
  }
  bumps = 0;
  const hint = layout.guide?.[before.moves];
  if (hint && (hint.direction !== direction || (hint.phase === 'past' && before.phase !== 'past'))) {
    onGuideRoute = false;
  }

  run = movement.run;
  message = movement.collected;
  if (message !== null) run = placePickup(board, run, choosePickup(board, run));
  render(run, { reward: message !== null });
  updateOverlay();
}

function toggle() {
  if (!run || mapOpen) return;
  const next = flipPhase(run);
  if (next === run) return;
  run = next;
  render(run);
  updateOverlay();
}

function showMap(open) {
  if (!run || mapOpen === open || (open && statusOf(run) !== 'playing')) return;
  mapOpen = open;
  if (open && run.collected > 0) usedMap = true;
  render(run, { instant: true, map: open });
  updateOverlay();
}

for (const button of moves) button.addEventListener('click', () => doMove(button.dataset.direction));
phaseButton.addEventListener('click', toggle);
restart.addEventListener('click', () => { if (board) start(); });
skip.addEventListener('click', () => {
  showGuide = !showGuide;
  updateOverlay();
});
mapButton.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return;
  mapButton.setPointerCapture(event.pointerId);
  showMap(true);
});
for (const eventName of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) {
  mapButton.addEventListener(eventName, () => showMap(false));
}
mapButton.addEventListener('contextmenu', (event) => event.preventDefault());
window.addEventListener('blur', () => showMap(false));

window.addEventListener('keydown', (event) => {
  if (!run || event.altKey || event.ctrlKey || event.metaKey) return;
  const key = event.key.toLowerCase();
  const mapFocus = event.target === mapButton && (event.code === 'Space' || event.key === 'Enter');
  if (key === 'm' || mapFocus) {
    event.preventDefault();
    if (!event.repeat) showMap(true);
    return;
  }
  const direction = event.key.startsWith('Arrow') ? event.key.slice(5).toLowerCase() : '';
  if (Object.hasOwn(directions, direction)) {
    event.preventDefault();
    if (!event.repeat) doMove(direction);
  } else if (event.code === 'Space' && !event.target.matches?.('#restart, #skip')) {
    event.preventDefault();
    if (!event.repeat) toggle();
  } else if (key === 'r' && !event.repeat) {
    start();
  }
});
window.addEventListener('keyup', (event) => {
  if (event.key.toLowerCase() === 'm' ||
      (event.target === mapButton && (event.code === 'Space' || event.key === 'Enter'))) {
    event.preventDefault();
    showMap(false);
  }
});

try {
  const response = await fetch(new URL('../layouts/moon-maze.json', import.meta.url));
  if (!response.ok) throw new Error('Layout could not be loaded.');
  layout = await response.json();
  board = compileBoard(layout);
  render = createRenderer(canvas, board);
  start();
} catch (error) {
  prompt.textContent = 'Maze unavailable';
  help.textContent = error.message;
}
