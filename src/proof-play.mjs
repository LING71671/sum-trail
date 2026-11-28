import { compileOrder, directions, flipProof, matchingLines, startProof, stepProof, undoProof } from './print.mjs';
import { firstOrder, generateOrder } from './orders.mjs';
import { createPressView } from './proof-view.mjs';
import { createFootsteps } from './footsteps.mjs';
import { proofText } from './proof-text.mjs';

const paper = document.querySelector('#paper');
const matched = document.querySelector('#matched');
const face = document.querySelector('#face');
const prompt = document.querySelector('#prompt');
const help = document.querySelector('#help');
const phase = document.querySelector('#phase');
const phaseCap = phase.querySelector('.control-cap');
const map = document.querySelector('#map');
const restart = document.querySelector('#restart');
const next = document.querySelector('#next');
const skip = document.querySelector('#skip');
const outcome = document.querySelector('#outcome');
const record = document.querySelector('#step-record');
const undo = document.querySelector('#undo');
const languageButton = document.querySelector('#language');
const soundButton = document.querySelector('#sound');
const rulesOpen = document.querySelector('#rules-open');
const rulesDialog = document.querySelector('#rules-dialog');
const rulesBody = document.querySelector('#rules-body');
const arrows = [...document.querySelectorAll('[data-direction]')];
const render = createPressView(paper);
const footsteps = createFootsteps();

const lesson = [
  { direction: 'right', face: -1 },
  { direction: 'down', face: 1 },
  { direction: 'right', face: 1 },
];

const languageKey = 'proof-in-moonlight.language';
const soundKey = 'sum-trail.sound';
let language = 'en';
let soundEnabled = true;
try {
  if (localStorage.getItem(languageKey) === 'zh-CN') language = 'zh-CN';
  soundEnabled = localStorage.getItem(soundKey) !== 'off';
} catch {
  // Storage can be unavailable in embedded play.
}
let text = proofText[language];

function localizePage() {
  document.documentElement.lang = language;
  document.title = text.game;
  for (const element of document.querySelectorAll('[data-i18n]')) {
    element.textContent = text[element.dataset.i18n];
  }
  for (const element of document.querySelectorAll('[data-i18n-label]')) {
    element.setAttribute('aria-label', text[element.dataset.i18nLabel]);
  }
  languageButton.textContent = text.language;
  languageButton.lang = text.alternateLang;
  languageButton.setAttribute('aria-label', text.languageLabel);
  undo.title = text.undoTitle;
  const sections = text.rulesSections.map(({ title, paragraphs, image, alt, caption }) => {
    const section = document.createElement('section');
    const copy = document.createElement('div');
    const heading = document.createElement('h3');
    heading.textContent = title;
    copy.append(heading);
    for (const paragraph of paragraphs) {
      const details = document.createElement('p');
      details.textContent = paragraph;
      copy.append(details);
    }
    const figure = document.createElement('figure');
    const screenshot = document.createElement('img');
    screenshot.dataset.src = `assets/rules/${image}.webp`;
    screenshot.alt = alt;
    const note = document.createElement('figcaption');
    note.textContent = caption;
    figure.append(screenshot, note);
    section.append(copy, figure);
    return section;
  });
  rulesBody.replaceChildren(...sections);
}

const tutorial = compileOrder(firstOrder);
let order = tutorial;
let run = startProof(order);
let nextOrder;
let queueVersion = 0;
let worker;
let sheet = 0;
let bumps = 0;
let showGuide = true;
let offLessonAt = null;
let mapOpen = false;
let pendingShift = null;

function show(options = {}) {
  render(order, run, { full: mapOpen || run.status !== 'printing', labels: text.canvas, ...options });
}

function showControls() {
  const lines = matchingLines(order, run.marks);
  const lineCount = order.size * 2;
  matched.value = lines + '/' + lineCount;
  face.textContent = run.face > 0 ? text.charcoal : text.moonWhite;
  phase.setAttribute('aria-pressed', String(run.face < 0));
  phaseCap.textContent = run.face > 0 ? '−' : '+';
  phase.title = run.face > 0 ? text.toMinus : text.toPlus;
  map.setAttribute('aria-pressed', String(mapOpen));
  paper.dataset.face = run.face > 0 ? 'charcoal' : 'moon-white';
  paper.dataset.view = mapOpen || run.status !== 'printing' ? 'full' : 'local';
  paper.setAttribute('aria-label', paper.dataset.view === 'full' ? text.fullLabel : text.localLabel);
  paper.dataset.status = run.status;
  const printing = run.status === 'printing' && !mapOpen;
  phase.disabled = !printing;
  map.disabled = run.status !== 'printing';
  undo.disabled = !printing || !run.history;
  arrows.forEach((button) => { button.disabled = !printing; });

  const lessonIndex = run.walked - run.startWalked;
  const hint = sheet === 0 && showGuide && offLessonAt === null ? lesson[lessonIndex] : null;
  const needsFlip = hint && hint.face !== run.face;
  phase.dataset.cue = String(printing && Boolean(needsFlip));
  arrows.forEach((button) => {
    button.dataset.cue = String(printing && !needsFlip && hint?.direction === button.dataset.direction);
  });
  skip.hidden = !printing || sheet > 0 || offLessonAt !== null;
  skip.textContent = showGuide ? text.hide : text.show;
  outcome.hidden = run.status !== 'complete';
  next.disabled = !nextOrder;
  record.value = outcome.hidden ? '' : String(run.walked - run.startWalked);

  if (run.status === 'complete') {
    prompt.textContent = text.complete;
    help.textContent = nextOrder ? text.feed : text.preparing;
  } else if (mapOpen) {
    prompt.textContent = text.readProof;
    help.textContent = text.readMargins;
  } else if (hint) {
    const copy = text.lesson[lessonIndex];
    prompt.textContent = needsFlip ? copy.flip : copy.title;
    help.textContent = needsFlip ? copy.why : copy.how;
  } else if (lines === lineCount) {
    prompt.textContent = text.cluesMatch;
    help.textContent = text.reachExit;
  } else if (run.at === order.to) {
    prompt.textContent = text.unfinished;
    help.textContent = text.fixProof;
  } else {
    prompt.textContent = text.matchMargins;
    help.textContent = text.basicHelp;
  }
}

function acceptPaper(version, data) {
  if (version !== queueVersion) return;
  nextOrder = compileOrder(data);
  showControls();
}

function requestPaper() {
  const version = ++queueVersion;
  const seed = sheet === 0 ? 47 : crypto.getRandomValues(new Uint32Array(1))[0];
  nextOrder = null;
  if (worker) {
    worker.postMessage({ seed, version });
  } else {
    setTimeout(() => acceptPaper(version, generateOrder(seed) ?? generateOrder(47)), 0);
  }
}

if (typeof Worker === 'function') {
  try {
    worker = new Worker(new URL('./proof-worker.mjs', import.meta.url), { type: 'module' });
    worker.addEventListener('message', ({ data }) => acceptPaper(data.version, data.order));
    worker.addEventListener('error', () => {
      worker.terminate();
      worker = null;
      requestPaper();
    });
  } catch {
    worker = null;
  }
}

function reset() {
  sheet = 0;
  order = tutorial;
  run = startProof(order);
  mapOpen = false;
  offLessonAt = null;
  bumps = 0;
  pendingShift = null;
  requestPaper();
  show({ instant: true });
  showControls();
}

function feedPaper() {
  if (run.status !== 'complete' || !nextOrder) return;
  order = nextOrder;
  run = startProof(order, run.walked);
  sheet++;
  mapOpen = false;
  bumps = 0;
  requestPaper();
  show({ instant: true });
  showControls();
}

function move(direction) {
  if (mapOpen || run.status !== 'printing') return;
  const before = run;
  const after = stepProof(order, before, direction);
  if (after === before) {
    bumps++;
    show({ bump: directions[direction], gold: bumps % 5 === 0 });
    return;
  }
  bumps = 0;
  const hint = sheet === 0 && lesson[before.walked - before.startWalked];
  if (offLessonAt === null && hint && (hint.direction !== direction || hint.face !== before.face)) {
    offLessonAt = after.walked;
  }
  run = after;
  if (soundEnabled) footsteps.play(run.face);
  show({ direction: directions[direction] });
  showControls();
}

function undoMove() {
  if (mapOpen) return;
  const previous = undoProof(run);
  if (previous === run) return;
  run = previous;
  if (offLessonAt !== null && run.walked < offLessonAt) offLessonAt = null;
  bumps = 0;
  show();
  showControls();
}

function flip() {
  pendingShift = null;
  if (mapOpen || run.status !== 'printing') return;
  run = flipProof(run);
  show();
  showControls();
}

function holdProof(open) {
  if (mapOpen === open || (open && run.status !== 'printing')) return;
  mapOpen = open;
  show({ instant: true });
  showControls();
}

for (const button of arrows) button.addEventListener('click', () => move(button.dataset.direction));
phase.addEventListener('click', flip);
undo.addEventListener('click', undoMove);
restart.addEventListener('click', reset);
next.addEventListener('click', feedPaper);
skip.addEventListener('click', () => { showGuide = !showGuide; showControls(); });
soundButton.setAttribute('aria-pressed', String(soundEnabled));
soundButton.addEventListener('click', () => {
  soundEnabled = !soundEnabled;
  soundButton.setAttribute('aria-pressed', String(soundEnabled));
  if (!soundEnabled) footsteps.stop();
  try {
    localStorage.setItem(soundKey, soundEnabled ? 'on' : 'off');
  } catch {
    // The sound setting still applies to the current tab.
  }
});
languageButton.addEventListener('click', () => {
  language = text.alternateLang;
  text = proofText[language];
  try {
    localStorage.setItem(languageKey, language);
  } catch {
    // The current tab still uses the selected language.
  }
  localizePage();
  show({ instant: true });
  showControls();
});
rulesOpen.addEventListener('click', () => {
  pendingShift = null;
  holdProof(false);
  for (const screenshot of rulesBody.querySelectorAll('img[data-src]')) {
    screenshot.src = screenshot.dataset.src;
    delete screenshot.dataset.src;
  }
  rulesDialog.showModal();
  rulesBody.parentElement.scrollTop = 0;
});
rulesDialog.addEventListener('close', () => rulesOpen.focus());

map.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return;
  map.setPointerCapture(event.pointerId);
  holdProof(true);
});
for (const event of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) {
  map.addEventListener(event, () => holdProof(false));
}
map.addEventListener('contextmenu', (event) => event.preventDefault());
window.addEventListener('blur', () => {
  pendingShift = null;
  holdProof(false);
});

function mapKey(event) {
  return event.key.toLowerCase() === 'm' ||
    (event.target === map && (event.key === 'Enter' || event.code === 'Space'));
}
window.addEventListener('keydown', (event) => {
  if (event.key === 'Shift') {
    if (!event.repeat) {
      pendingShift = pendingShift === null && !rulesDialog.open && !event.altKey && !event.ctrlKey && !event.metaKey
        ? event.code : null;
    }
    return;
  }
  pendingShift = null;
  if (rulesDialog.open) return;
  if (event.key.toLowerCase() === 'z' && !event.altKey && !event.shiftKey && !event.repeat) {
    event.preventDefault();
    undoMove();
    return;
  }
  if (event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
  const arrow = event.key.startsWith('Arrow') ? event.key.slice(5).toLowerCase() : '';
  if (mapKey(event)) {
    event.preventDefault();
    holdProof(true);
  } else if (Object.hasOwn(directions, arrow)) {
    event.preventDefault();
    move(arrow);
  } else if (event.key.toLowerCase() === 'r') {
    reset();
  } else if (event.key === 'Enter' && run.status === 'complete' && !event.target.matches?.('button')) {
    event.preventDefault();
    feedPaper();
  }
});
window.addEventListener('keyup', (event) => {
  if (event.key === 'Shift') {
    const flipOnRelease = pendingShift === event.code && !event.shiftKey && !rulesDialog.open;
    pendingShift = null;
    if (flipOnRelease) flip();
    return;
  }
  if (!rulesDialog.open && mapKey(event)) {
    event.preventDefault();
    holdProof(false);
  }
});
localizePage();
reset();
