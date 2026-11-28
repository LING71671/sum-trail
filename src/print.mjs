export const directions = Object.freeze({
  up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0],
});

export function runsOf(line) {
  const runs = [];
  let sum = null;
  for (const value of line) {
    if (value === 0) {
      if (sum !== null) runs.push(sum);
      sum = null;
    } else {
      sum = (sum ?? 0) + value;
    }
  }
  if (sum !== null) runs.push(sum);
  return runs;
}

export function cellsInLine(size, axis, index) {
  return Array.from({ length: size }, (_, offset) =>
    axis === 'rows' ? index * size + offset : offset * size + index);
}

export function indexAt(order, [x, y]) {
  return y * order.size + x;
}

export function locationOf(order, cell) {
  return [cell % order.size, Math.floor(cell / order.size)];
}

export function compileOrder(data) {
  const { weights, rows, columns, start, end } = data;
  if (!Array.isArray(weights) || weights.length < 2 ||
      weights.some((row) => !Array.isArray(row) || row.length !== weights.length ||
        row.some((weight) => !Number.isSafeInteger(weight) || weight < 1))) {
    throw new Error('An order needs a square grid of positive tile weights.');
  }
  const size = weights.length;
  for (const side of [rows, columns]) {
    if (!Array.isArray(side) || side.length !== size ||
        side.some((line) => !Array.isArray(line) || line.some((value) => !Number.isSafeInteger(value)))) {
      throw new Error('An order needs signed run clues for each row and column.');
    }
  }
  for (const position of [start, end]) {
    if (!Array.isArray(position) || position.length !== 2 ||
        position.some((part) => !Number.isSafeInteger(part) || part < 0 || part >= size)) {
      throw new Error('Both endpoints must be on the paper.');
    }
  }
  const order = { weights, rows, columns, start, end, size, values: weights.flat(),
    from: indexAt({ size }, start), to: indexAt({ size }, end) };
  if (order.from === order.to) throw new Error('The exit must be away from the starting tile.');
  return order;
}

export function printClues(size, values) {
  const result = {};
  for (const axis of ['rows', 'columns']) {
    result[axis] = Array.from({ length: size }, (_, i) => runsOf(
      cellsInLine(size, axis, i).map((cell) => values[cell]),
    ));
  }
  return result;
}

export function sameClues(a, b) {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

export function matchingLines(order, marks) {
  const clues = printClues(order.size, marks);
  return ['rows', 'columns'].reduce((total, axis) => total +
    clues[axis].filter((line, i) => sameClues(line, order[axis][i])).length, 0);
}

export function proofMatches(order, marks) {
  return matchingLines(order, marks) === order.size * 2;
}

export function startProof(order, total = 0) {
  const marks = Array(order.size * order.size).fill(0);
  marks[order.from] = order.values[order.from];
  return { at: order.from, marks, face: 1, walked: total, startWalked: total, history: null, status: 'printing' };
}

export function flipProof(run) {
  return run.status === 'printing' ? { ...run, face: -run.face } : run;
}

export function destination(order, cell, direction) {
  const [x, y] = locationOf(order, cell);
  const [dx, dy] = directions[direction] ?? [0, 0];
  const next = [x + dx, y + dy];
  if (next.some((value) => value < 0 || value >= order.size) || (!dx && !dy)) return null;
  return indexAt(order, next);
}

export function stepProof(order, run, direction) {
  if (run.status !== 'printing') return run;
  const at = destination(order, run.at, direction);
  if (at === null) return run;
  const placed = run.marks[at] === 0;
  const marks = [...run.marks];
  if (placed) marks[at] = order.values[at] * run.face;
  const status = at === order.to && proofMatches(order, marks) ? 'complete' : 'printing';
  const history = { at: run.at, stamp: placed ? at : null, previous: run.history };
  return { ...run, at, marks, walked: run.walked + 1, history, status };
}

export function undoProof(run) {
  if (run.status !== 'printing' || !run.history) return run;
  const { at, stamp, previous } = run.history;
  const marks = [...run.marks];
  if (stamp !== null) marks[stamp] = 0;
  return { ...run, at, marks, walked: run.walked - 1, history: previous };
}
