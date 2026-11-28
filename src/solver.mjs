import { advanceFrame, cellIndex, coordinates, directions, statusOf, wallShiftAt } from './maze.mjs';

function frameKey({ cell, previousCell, present, past }) {
  return [cell, previousCell, present, past].join(':');
}

function shiftInWindow(board, frame, target) {
  const [x, y] = coordinates(board, frame.cell);
  const { open, close } = wallShiftAt(board, target, frame.present);
  return [open, close].every(([[a, b], [c, d]]) => {
    const line = a === c
      ? [a, Math.max(b, d), a + 1, Math.max(b, d)]
      : [Math.max(a, c), b, Math.max(a, c), b + 1];
    return line[0] >= x - 1 && line[1] >= y - 1 && line[2] <= x + 2 && line[3] <= y + 2;
  });
}

function successors(board, frame) {
  return Object.keys(directions).flatMap((direction) => {
    const present = advanceFrame(board, frame, 'present', direction);
    if (present) return [{ frame: present, direction, phase: 'present' }];
    const past = advanceFrame(board, frame, 'past', direction);
    return past ? [{ frame: past, direction, phase: 'past' }] : [];
  });
}

/**
 * Breadth-first search over position and the two wall states. Same-direction
 * moves that work in both phases lead to the same state and count once.
 */
function search(board, frame, maxMoves) {
  const root = { frame, route: [], ways: 1, outOfWindowMoves: 0 };
  let frontier = new Map([[frameKey(frame), root]]);
  const visited = new Set();
  const nearest = new Map();

  for (let distance = 0; distance <= maxMoves && frontier.size > 0; distance++) {
    for (const [key, node] of frontier) {
      visited.add(key);
      const first = nearest.get(node.frame.cell);
      if (!first) {
        nearest.set(node.frame.cell, { ...node, distance });
      } else if (first.distance === distance) {
        first.ways = Math.min(2, first.ways + node.ways);
        if (node.outOfWindowMoves < first.outOfWindowMoves) {
          first.frame = node.frame;
          first.route = node.route;
          first.outOfWindowMoves = node.outOfWindowMoves;
        }
      }
    }
    if (distance === maxMoves) break;

    const next = new Map();
    for (const node of frontier.values()) {
      for (const action of successors(board, node.frame)) {
        const key = frameKey(action.frame);
        if (visited.has(key)) continue;
        const outOfWindowMoves = node.outOfWindowMoves + Number(!shiftInWindow(board, node.frame, action.frame.cell));
        const existing = next.get(key);
        const ways = Math.min(2, node.ways + (existing?.ways ?? 0));
        if (existing && existing.outOfWindowMoves <= outOfWindowMoves) {
          existing.ways = ways;
        } else {
          const move = { direction: action.direction, phase: action.phase };
          next.set(key, { frame: action.frame, ways, route: [...node.route, move], outOfWindowMoves });
        }
      }
    }
    frontier = next;
  }
  return nearest;
}

function summary(result) {
  if (!result) return null;
  return {
    distance: result.distance,
    unique: result.ways === 1,
    outOfWindowMoves: result.outOfWindowMoves,
    pastMoves: result.route.filter((move) => move.phase === 'past').length,
    route: result.route,
  };
}

export function analyzeRoute(board, run, at, maxMoves = run.stepsLeft) {
  if (!Number.isSafeInteger(maxMoves) || maxMoves < 0) throw new Error('Invalid search distance.');
  return summary(search(board, run.frame, maxMoves).get(cellIndex(board, at)));
}

function pastCount(route) {
  return route.filter((move) => move.phase === 'past').length;
}

/**
 * Use the existing budget exactly. When a unique route fixes the arrival
 * state, the reward can plan ahead to a harder target. A one-step target
 * remains available from every arrival because of the permanent loop.
 */
export function choosePickup(board, run, maxReward = 7) {
  if (statusOf(run) !== 'awaiting-pickup') throw new Error('Finish the active pickup first.');
  if (!Number.isSafeInteger(maxReward) || maxReward < 1) throw new Error('Invalid reward limit.');
  const targets = [...search(board, run.frame, run.stepsLeft).values()]
    .filter((entry) => entry.distance === run.stepsLeft)
    .sort((a, b) => a.outOfWindowMoves - b.outOfWindowMoves || a.ways - b.ways || pastCount(b.route) - pastCount(a.route));
  const target = targets[0];
  if (!target) throw new Error('No pickup can be reached in exactly ' + run.stepsLeft + ' steps.');

  let reward = 1;
  if (target.ways === 1) {
    const next = [...search(board, target.frame, maxReward).values()]
      .filter((entry) => entry.distance > 0 && entry.ways === 1)
      .sort((a, b) => a.outOfWindowMoves - b.outOfWindowMoves || pastCount(b.route) - pastCount(a.route) || b.distance - a.distance);
    reward = next[0]?.distance ?? reward;
  }
  return { at: coordinates(board, target.frame.cell), value: reward };
}
