import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  compileBoard, coordinates, createRun, flipPhase, overviewOf, placePickup, statusOf, step, viewWindow,
} from '../src/maze.mjs';
import { analyzeRoute, choosePickup } from '../src/solver.mjs';

const layout = JSON.parse(readFileSync(new URL('../layouts/moon-maze.json', import.meta.url), 'utf8'));
const board = compileBoard(layout);
const fresh = () => placePickup(board, createRun(board, layout.start), layout.firstPickup);

test('the guide has one three-step route, with the final move held open by the past', () => {
  const result = analyzeRoute(board, fresh(), layout.firstPickup.at);
  assert.deepEqual(result, {
    distance: 3, unique: true, outOfWindowMoves: 0, pastMoves: 1,
    route: [
      { direction: 'up', phase: 'present' },
      { direction: 'left', phase: 'present' },
      { direction: 'left', phase: 'past' },
    ],
  });
  assert.deepEqual(result.route, layout.guide.map(({ direction, phase }) => ({ direction, phase })));
});

test('only the previous position on the plate holds the gate in the past', () => {
  const start = fresh();
  const onPlate = step(board, start, 'up').run;
  assert.equal(onPlate.frame.past, start.frame.present);
  assert.notEqual(onPlate.frame.present, start.frame.present);
  assert.deepEqual(coordinates(board, onPlate.frame.cell), layout.pressureGates[0].plate);

  const atGate = step(board, onPlate, 'left').run;
  assert.equal(atGate.stepsLeft, 1);
  assert.equal(step(board, atGate, 'left').run, atGate);
  const past = flipPhase(atGate);
  assert.equal(past.stepsLeft, 1);
  assert.equal(past.frame, atGate.frame);
  assert.deepEqual(flipPhase(past), atGate);
  assert.ok(viewWindow(board, past).rows[1][1].exits.includes('left'));
  assert.equal(viewWindow(board, past).rows[1][2].occupant, 'trace');

  const noFootprint = { ...past, frame: { ...past.frame, previousCell: null } };
  assert.ok(!viewWindow(board, noFootprint).rows[1][1].exits.includes('left'));
  const next = step(board, past, 'left').run;
  assert.equal(next.frame.past, atGate.frame.present);
  assert.equal(next.phase, 'present');
  assert.equal(next.stepsLeft, 5);
});

test('guide grooves reveal both wall slots before each intended move', () => {
  let run = fresh();
  for (const action of layout.guide) {
    if (run.phase !== action.phase) run = flipPhase(run);
    const [x, y] = coordinates(board, run.frame.cell);
    const moved = step(board, run, action.direction);
    assert.equal(moved.moved, true);
    for (const [[ax, ay], [bx, by]] of [moved.shift.open, moved.shift.close]) {
      const line = ax === bx
        ? [ax, Math.max(ay, by), ax + 1, Math.max(ay, by)]
        : [Math.max(ax, bx), ay, Math.max(ax, bx), ay + 1];
      assert.ok(line[0] >= x - 1 && line[2] <= x + 2 && line[1] >= y - 1 && line[3] <= y + 2);
    }
    run = moved.run;
  }
});

test('an already unwinnable route can continue until its last step', () => {
  let run = fresh();
  for (const direction of ['right', 'left']) {
    run = step(board, run, direction).run;
    assert.equal(statusOf(run), 'playing');
  }
  run = step(board, run, 'right').run;
  assert.equal(run.stepsLeft, 0);
  assert.equal(statusOf(run), 'lost');
  assert.equal(run.moves, 3);
  assert.equal(step(board, run, 'left').run, run);
});

test('the final step refills the budget for exact future pickups in the same maze', () => {
  let run = fresh();
  let target = layout.firstPickup;
  let walked = 0;
  for (let index = 0; index < 24; index++) {
    const route = analyzeRoute(board, run, target.at);
    assert.equal(route.distance, run.stepsLeft);
    for (const action of route.route) {
      if (run.phase !== action.phase) run = flipPhase(run);
      const movement = step(board, run, action.direction);
      assert.equal(movement.moved, true);
      run = movement.run;
    }
    assert.equal(statusOf(run), 'awaiting-pickup');
    assert.equal(run.stepsLeft, target.value);
    assert.equal(run.collected, index + 1);
    walked += route.distance;
    assert.equal(run.moves, walked);
    target = choosePickup(board, run);
    run = placePickup(board, run, target);
  }
});

test('the overall map shows fixed geometry and the actual digit independently of phase', () => {
  const run = fresh();
  const map = overviewOf(board, run);
  assert.deepEqual(map, overviewOf(board, flipPhase(run)));
  assert.deepEqual(map.player, layout.start.at);
  assert.deepEqual(map.pickup, layout.firstPickup);
  assert.equal(map.cells.length, board.size * board.size);
  const gate = map.cells.find(({ at }) => at[0] === 1 && at[1] === 2);
  assert.ok(!gate.barriers.includes('left'));
  const window = viewWindow(board, run);
  assert.ok(window.rows.length === 3 && window.rows.every((row) => row.length === 3));
});

test('a broken permanent loop is rejected at the authoring boundary', () => {
  assert.throws(() => compileBoard({ ...layout, fixedLoop: layout.fixedLoop.slice(1) }), /visit every cell/);
});
