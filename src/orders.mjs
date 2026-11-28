import { compileOrder, printClues } from './print.mjs';
import { analyzeProof, enumerateLine, findWalk } from './proof-solver.mjs';

export const firstOrder = {
  weights: [[2, 1, 3, 1], [2, 1, 2, 1], [1, 2, 1, 2], [1, 3, 2, 1]],
  rows: [[], [-1], [3], []],
  columns: [[], [1], [-1], [2]],
  start: [1, 1],
  end: [3, 2],
};

function randomFor(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

const pick = (items, random) => items[Math.floor(random() * items.length)];
const distance = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);

function clueBuckets(weights, pins) {
  const groups = Array.from({ length: weights.length + 1 }, () => new Map());
  for (const { values, clue } of enumerateLine(weights)) {
    if (pins.some(({ at, positive }) => positive ? values[at] <= 0 : values[at] === 0)) continue;
    const group = groups[values.filter(Boolean).length];
    const key = clue.join(',');
    if (!group.has(key)) group.set(key, []);
    group.get(key).push(values);
  }
  return groups.map((group) => [...group.values()]);
}

function counts(size, marks, from, to, random) {
  const bins = Array(size).fill(0);
  bins[from]++;
  bins[to]++;
  for (let remaining = marks - 2; remaining > 0; remaining--) {
    const choices = bins.flatMap((count, index) => count < 4 ? [index] : []);
    bins[pick(choices, random)]++;
  }
  return bins;
}

/** Draw row orders, sample compatible columns, then check both against play. */
export function generateOrder(seed, maxBoards = 42) {
  const random = randomFor(seed);
  const size = 5;
  for (let board = 0; board < maxBoards; board++) {
    const weights = Array.from({ length: size }, () =>
      Array.from({ length: size }, () => 1 + Math.floor(random() * 3)));
    const start = [1 + Math.floor(random() * 3), 1 + Math.floor(random() * 3)];
    const ends = Array.from({ length: size * size }, (_, cell) => [cell % size, Math.floor(cell / size)])
      .filter((at) => distance(start, at) >= 2 && distance(start, at) <= 4);
    const end = pick(ends, random);

    const buckets = weights.map((values, row) => {
      const pins = [start, end].flatMap((point, i) =>
        point[1] === row ? [{ at: point[0], positive: i === 0 }] : []);
      return clueBuckets(values, pins);
    });
    const gap = distance(start, end);
    for (let attempt = 0; attempt < 280; attempt++) {
      const marks = 7 + Math.floor(random() * 4);
      const quotas = counts(size, marks, start[1], end[1], random);
      const active = quotas.flatMap((count, i) => count ? [i] : []);
      if (active.at(-1) - active[0] + 1 !== active.length) continue;
      const arrangements = [];
      for (let row = 0; row < size; row++) {
        const sameClue = pick(buckets[row][quotas[row]], random);
        if (!sameClue) break;
        const prior = arrangements.at(-1);
        const needsJoin = quotas[row] && prior?.some(Boolean);
        const fits = needsJoin ? sameClue.filter((line) => line.some((value, i) => value && prior[i])) : sameClue;
        if (!fits.length) break;
        arrangements.push(pick(fits, random));
      }
      if (arrangements.length !== size) continue;
      const { rows, columns } = printClues(size, arrangements.flat());
      if ([...rows, ...columns].filter((line) => line.length > 1).length < 2) continue;
      const data = { weights, rows, columns, start, end };
      const order = compileOrder(data);
      const result = analyzeProof(order, { routes: false });
      if (!result.unique || result.ambiguousLines < 5) continue;
      const { marks: signed } = result.proofs[0];
      if (signed.filter((value) => value < 0).length < 2 ||
          signed.filter((value) => value > 0).length < 2) continue;
      const route = findWalk(order, signed);
      if (route.length < Math.max(6, gap + 2)) continue;
      return data;
    }
  }
  return null;
}
