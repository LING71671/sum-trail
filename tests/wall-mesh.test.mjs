import test from 'node:test';
import assert from 'node:assert/strict';
import { clipWallLine, wallFootprint } from '../src/wall-mesh.mjs';

test('continuous wall strips have no exposed end face at their tile seam', () => {
  const mesh = wallFootprint([[0, 0, 0, 1], [0, 1, 0, 2]], 180);
  assert.deepEqual(mesh.sides.top, [[-6, -6, 6, -6]]);
  assert.deepEqual(mesh.sides.bottom, [[-6, 366, 6, 366]]);
  assert.equal(mesh.sides.right.reduce((length, [, start, , end]) => length + end - start, 0), 372);
});

test('a T junction hides the side where perpendicular walls meet', () => {
  const mesh = wallFootprint([[0, 0, 0, 2], [0, 1, 1, 1]], 180);
  assert.ok(mesh.sides.right.some(([x, start, , end]) => x === 186 && start === 174 && end === 186));
  assert.ok(!mesh.sides.right.some(([x, start, , end]) => x === 6 && start < 186 && end > 174));
});

test('viewport edges retain their walls and drop outside segments that only touch the window', () => {
  const visible = [0, 0, 3, 3];
  assert.deepEqual(clipWallLine([0, 0, 2, 0], visible), [0, 0, 2, 0]);
  assert.deepEqual(clipWallLine([3, 2, 3, 4], visible), [3, 2, 3, 3]);
  assert.deepEqual(clipWallLine([2, 3, 4, 3], visible), [2, 3, 3, 3]);
  assert.equal(clipWallLine([0, -1, 0, 0], visible), null);
  assert.equal(clipWallLine([2, 3, 2, 4], visible), null);
  assert.equal(clipWallLine([2, -1, 3, -1], visible), null);
});
