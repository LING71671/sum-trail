import test from 'node:test';
import assert from 'node:assert/strict';
import { compileOrder, flipProof, printClues, runsOf, startProof, stepProof, undoProof } from '../src/print.mjs';
import { analyzeProof } from '../src/proof-solver.mjs';
import { firstOrder, generateOrder } from '../src/orders.mjs';

const tutorial = compileOrder(firstOrder);

function walk(order, route, total = 0) {
  let run = startProof(order, total);
  for (const { direction, face } of route) {
    if (run.face !== face) run = flipProof(run);
    run = stepProof(order, run, direction);
  }
  return run;
}

test('a blank separates runs and a mixed-sign run may total zero', () => {
  assert.deepEqual(runsOf([2, -2, 0, 1, 2, 0, -1]), [0, 3, -1]);
  assert.deepEqual(runsOf([0, 0]), []);
});

test('the tutorial has a unique signed print and a three-move solution', () => {
  const { proofs, unique } = analyzeProof(tutorial);
  assert.equal(unique, true);
  assert.deepEqual(proofs[0].route, [
    { direction: 'right', face: -1 }, { direction: 'down', face: 1 }, { direction: 'right', face: 1 },
  ]);
  const run = walk(tutorial, proofs[0].route);
  assert.equal(run.status, 'complete');
  assert.equal(run.walked, 3);
  assert.deepEqual(printClues(tutorial.size, run.marks), { rows: tutorial.rows, columns: tutorial.columns });
});

test('reaching the exit with the wrong line clues leaves the proof open', () => {
  const route = [
    { direction: 'right', face: 1 }, { direction: 'down', face: 1 }, { direction: 'right', face: -1 },
  ];
  const run = walk(tutorial, route);
  assert.equal(run.at, tutorial.to);
  assert.equal(run.marks.reduce((sum, value) => sum + value, 0), 2);
  assert.equal(run.status, 'printing');
  assert.equal(stepProof(tutorial, run, 'left').walked, 4);
});

test('a flip spends no moves and a revisited tile keeps its original sign', () => {
  const before = startProof(tutorial);
  const back = flipProof(before);
  assert.equal(back.walked, before.walked);
  assert.equal(back.history, before.history);
  const out = stepProof(tutorial, back, 'right');
  const returnToInk = stepProof(tutorial, out, 'left');
  assert.equal(returnToInk.marks[tutorial.from], 1);
  assert.equal(returnToInk.walked, 2);
  assert.equal(returnToInk.status, 'printing');
});

test('blocked edge movement preserves position, steps, and undo history', () => {
  const start = { ...startProof(tutorial), at: 0 };
  assert.equal(stepProof(tutorial, start, 'left'), start);
});

test('generated orders require a detour and both signs and preserve cumulative score', () => {
  let walked = 3;
  for (const seed of [47, 61, 97]) {
    const data = generateOrder(seed);
    assert.ok(data);
    const order = compileOrder(data);
    const { proofs, unique, ambiguousLines } = analyzeProof(order);
    assert.equal(unique, true);
    assert.ok(ambiguousLines >= 5);
    const route = proofs[0].route;
    const gap = Math.abs(data.end[0] - data.start[0]) + Math.abs(data.end[1] - data.start[1]);
    assert.ok(route.length >= gap + 2);
    assert.ok(route.some(({ face }) => face > 0) && route.some(({ face }) => face < 0));
    const run = walk(order, route, walked);
    walked += route.length;
    assert.equal(run.status, 'complete');
    assert.equal(run.walked, walked);
  }
});

test('extra moves do not end the run before a matching proof reaches the exit', () => {
  const route = [
    { direction: 'right', face: -1 }, { direction: 'left', face: -1 },
    { direction: 'right', face: -1 }, { direction: 'down', face: 1 }, { direction: 'right', face: 1 },
  ];
  const run = walk(tutorial, route);
  assert.equal(run.status, 'complete');
  assert.equal(run.walked, 5);
});

test('undo reverses one move, preserves older stamps and keeps the selected face', () => {
  const start = startProof(tutorial, 10);
  const out = stepProof(tutorial, flipProof(start), 'right');
  const roundTrip = flipProof(stepProof(tutorial, out, 'left'));
  const back = undoProof(roundTrip);
  assert.equal(back.at, out.at);
  assert.equal(back.marks[out.at], -2);
  assert.equal(back.face, 1);
  assert.equal(back.walked, 11);
  const clean = undoProof(back);
  assert.equal(clean.at, start.at);
  assert.equal(clean.walked, 10);
  assert.deepEqual(clean.marks, start.marks);
  assert.equal(undoProof(clean), clean);
});

test('signed clues can match a disconnected pattern without a playable route', () => {
  const order = compileOrder({
    weights: [[1, 1], [1, 1]],
    rows: [[1], [1]], columns: [[1], [1]], start: [0, 0], end: [1, 1],
  });
  assert.equal(analyzeProof(order).proofs.length, 0);
});
