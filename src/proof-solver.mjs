import { cellsInLine, destination, directions, runsOf, sameClues } from './print.mjs';

const empty = 1;
const ink = 2;
const blind = 4;

function signBit(value) {
  return value === 0 ? empty : value > 0 ? ink : blind;
}

export function enumerateLine(weights) {
  const all = [];
  function fill(prefix) {
    if (prefix.length === weights.length) {
      all.push({ values: prefix, clue: runsOf(prefix) });
      return;
    }
    const weight = weights[prefix.length];
    for (const value of [0, weight, -weight]) fill([...prefix, value]);
  }
  fill([]);
  return all;
}

function restrict(lines, allowed) {
  let changed = true;
  while (changed) {
    changed = false;
    for (const line of lines) {
      const remaining = line.domain.filter((values) =>
        values.every((value, i) => (allowed[line.cells[i]] & signBit(value)) !== 0));
      if (remaining.length === 0) return false;
      if (remaining.length !== line.domain.length) {
        line.domain = remaining;
        changed = true;
      }
      for (let i = 0; i < line.cells.length; i++) {
        const seen = remaining.reduce((mask, values) => mask | signBit(values[i]), 0);
        const cell = line.cells[i];
        const next = allowed[cell] & seen;
        if (next !== allowed[cell]) {
          allowed[cell] = next;
          changed = true;
        }
      }
    }
  }
  return true;
}

export function connectedPrint(order, marks) {
  if (!marks[order.from] || !marks[order.to]) return false;
  const seen = new Set([order.from]);
  const pending = [order.from];
  for (let i = 0; i < pending.length; i++) {
    for (const direction of Object.keys(directions)) {
      const next = destination(order, pending[i], direction);
      if (next === null || !marks[next] || seen.has(next)) continue;
      seen.add(next);
      pending.push(next);
    }
  }
  return seen.size === marks.filter(Boolean).length;
}

export function findWalk(order, marks) {
  const bits = marks.map((value, cell) => value === 0 ? 0n : 1n << BigInt(cell));
  const target = bits.reduce((mask, bit) => mask | bit, 0n);
  if (!connectedPrint(order, marks)) return null;
  const root = { at: order.from, seen: bits[order.from], route: [] };
  let frontier = [root];
  const visited = new Set([root.at + ':' + root.seen]);

  while (frontier.length) {
    const next = [];
    for (const node of frontier) {
      if (node.at === order.to && node.seen === target) return node.route;
      for (const direction of Object.keys(directions)) {
        const at = destination(order, node.at, direction);
        if (at === null || !bits[at]) continue;
        const seen = node.seen | bits[at];
        const key = at + ':' + seen;
        if (visited.has(key)) continue;
        visited.add(key);
        next.push({ at, seen, route: [...node.route, { direction, face: Math.sign(marks[at]) }] });
      }
    }
    frontier = next;
  }
  return null;
}

export function analyzeProof(order, { routes = true } = {}) {
  const lines = ['rows', 'columns'].flatMap((axis) => order[axis].map((clue, index) => {
    const cells = cellsInLine(order.size, axis, index);
    const domain = enumerateLine(cells.map((cell) => order.values[cell]))
      .filter((entry) => sameClues(entry.clue, clue))
      .map((entry) => entry.values);
    return { cells, domain };
  }));
  const ambiguousLines = lines.filter((line) => line.domain.length > 1).length;
  const allowed = Array(order.values.length).fill(empty | ink | blind);
  allowed[order.from] = ink;
  allowed[order.to] = ink | blind;
  const proofs = [];

  function find(candidates, signs) {
    if (proofs.length >= 2 || !restrict(candidates, signs)) return;
    const split = candidates.reduce((best, line, index) => (
      line.domain.length > 1 && (best < 0 || line.domain.length < candidates[best].domain.length)
    ) ? index : best, -1);
    if (split < 0) {
      const marks = candidates.slice(0, order.size).flatMap((line) => line.domain[0]);
      if (connectedPrint(order, marks)) proofs.push({ marks });
      return;
    }
    for (const values of candidates[split].domain) {
      const branch = candidates.map((line, i) => ({ ...line, domain: i === split ? [values] : line.domain }));
      find(branch, [...signs]);
      if (proofs.length >= 2) break;
    }
  }

  find(lines, allowed);
  if (routes) {
    for (const proof of proofs) proof.route = findWalk(order, proof.marks);
  }
  return { proofs, ambiguousLines, unique: proofs.length === 1 };
}
