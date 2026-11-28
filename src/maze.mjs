export const directions = Object.freeze({
  up: [0, -1],
  right: [1, 0],
  down: [0, 1],
  left: [-1, 0],
});

const opposite = { up: 'down', right: 'left', down: 'up', left: 'right' };

function directionBetween(from, to) {
  return Object.keys(directions).find((name) => {
    const [dx, dy] = directions[name];
    return to[0] - from[0] === dx && to[1] - from[1] === dy;
  });
}

export function cellIndex(board, at) {
  if (!Array.isArray(at) || at.length !== 2 ||
      at.some((value) => !Number.isSafeInteger(value) || value < 0 || value >= board.size)) {
    throw new Error('Invalid cell: ' + JSON.stringify(at));
  }
  return at[1] * board.size + at[0];
}

export function coordinates(board, cell) {
  return [cell % board.size, Math.floor(cell / board.size)];
}

function requirePositiveInteger(value, label) {
  if (!Number.isSafeInteger(value) || value < 1) {
    throw new Error(label + ' must be a positive integer.');
  }
}

/**
 * Compile authoring data into directional passages and one wall shift per cell.
 * The permanent loop is checked before any moving passages are added.
 */
export function compileBoard(layout) {
  const { name, size, fixedLoop, fixedPassages = [], gates, pressureGates = [], triggerRows } = layout;
  requirePositiveInteger(size, 'Board size');
  if (size < 2 || !Array.isArray(triggerRows) || triggerRows.length !== size) {
    throw new Error('Provide one trigger row for each row of a square board.');
  }
  const exits = Array.from({ length: size * size }, () => Object.create(null));
  const board = { name, size, exits };

  function connect(passage, gate = null, side = null, pressure = null) {
    if (!Array.isArray(passage) || passage.length !== 2) {
      throw new Error('A passage needs two adjacent cells.');
    }
    const [a, b] = passage;
    const from = cellIndex(board, a);
    const to = cellIndex(board, b);
    const direction = directionBetween(a, b);
    if (!direction) throw new Error('Nonadjacent passage: ' + JSON.stringify(passage));
    if (exits[from][direction]) throw new Error('Duplicate passage: ' + JSON.stringify(passage));
    exits[from][direction] = { to, gate, side, pressure };
    exits[to][opposite[direction]] = { to: from, gate, side, pressure };
  }

  if (!Array.isArray(fixedLoop) || fixedLoop.length !== exits.length ||
      new Set(fixedLoop.map((at) => cellIndex(board, at))).size !== exits.length) {
    throw new Error('The permanent loop must visit every cell once.');
  }
  fixedLoop.forEach((at, index) => connect([at, fixedLoop[(index + 1) % fixedLoop.length]]));
  fixedPassages.forEach((passage) => connect(passage));

  if (!Array.isArray(gates) || gates.length === 0) throw new Error('Define at least one wall pair.');
  const gateIndices = new Map();
  gates.forEach(({ id, passages, initiallyOpen }, index) => {
    if (typeof id !== 'string' || !id || /\s/.test(id) || gateIndices.has(id)) {
      throw new Error('Wall pair IDs must be unique tokens.');
    }
    if (!Array.isArray(passages) || passages.length !== 2 || (initiallyOpen !== 0 && initiallyOpen !== 1)) {
      throw new Error('Wall pair ' + id + ' needs two passages and an initial open side (0 or 1).');
    }
    gateIndices.set(id, index);
    passages.forEach((passage, side) => connect(passage, index, side));
  });

  const plates = new Map();
  for (const door of pressureGates) {
    const cell = cellIndex(board, door.plate);
    if (plates.has(cell)) throw new Error('A plate can hold only one door.');
    if (door.passage.some((at) => cellIndex(board, at) === cell)) {
      throw new Error('Place the pressure plate away from the doorway.');
    }
    connect(door.passage, null, null, cell);
    plates.set(cell, door);
  }

  const triggers = triggerRows.flatMap((row) => {
    const tokens = typeof row === 'string' ? row.trim().split(/\s+/) : [];
    if (tokens.length !== size || tokens.some((token) => !gateIndices.has(token))) {
      throw new Error('Each trigger row needs one known wall pair ID per cell.');
    }
    return tokens.map((token) => gateIndices.get(token));
  });

  return { ...board, gates, plates, triggers, initialWalls: gates.map((gate) => gate.initiallyOpen).join('') };
}

export function createRun(board, { at, steps }) {
  requirePositiveInteger(steps, 'Starting steps');
  return {
    frame: {
      cell: cellIndex(board, at),
      previousCell: null,
      present: board.initialWalls,
      past: board.initialWalls,
    },
    phase: 'present',
    stepsLeft: steps,
    moves: 0,
    collected: 0,
    pickup: null,
  };
}

export function statusOf(run) {
  if (run.stepsLeft === 0) return 'lost';
  return run.pickup ? 'playing' : 'awaiting-pickup';
}

export function placePickup(board, run, { at, value }) {
  if (statusOf(run) !== 'awaiting-pickup') throw new Error('The run cannot accept a pickup now.');
  requirePositiveInteger(value, 'Pickup value');
  const cell = cellIndex(board, at);
  if (cell === run.frame.cell) throw new Error('Place the pickup away from the player.');
  return { ...run, pickup: { cell, value } };
}

export function flipPhase(run) {
  if (statusOf(run) !== 'playing') return run;
  return { ...run, phase: run.phase === 'present' ? 'past' : 'present' };
}

function passageAt(board, frame, phase, direction) {
  const exit = board.exits[frame.cell][direction];
  if (!exit) return null;
  if (exit.pressure !== null) return phase === 'past' && frame.previousCell === exit.pressure ? exit : null;
  return exit.gate === null || Number(frame[phase][exit.gate]) === exit.side ? exit : null;
}

export function wallShiftAt(board, cell, present) {
  const index = board.triggers[cell];
  const { id, passages } = board.gates[index];
  const openSide = Number(present[index]);
  return { id, close: passages[openSide], open: passages[1 - openSide] };
}

/** Shared transition used by both players and the route analyzer. */
export function advanceFrame(board, frame, phase, direction) {
  const exit = passageAt(board, frame, phase, direction);
  if (!exit) return null;
  const index = board.triggers[exit.to];
  const newSide = frame.present[index] === '0' ? '1' : '0';
  return {
    cell: exit.to,
    previousCell: frame.cell,
    present: frame.present.slice(0, index) + newSide + frame.present.slice(index + 1),
    past: frame.present,
  };
}

export function step(board, run, direction) {
  if (statusOf(run) !== 'playing') return { run, moved: false, shift: null, collected: null };
  const frame = advanceFrame(board, run.frame, run.phase, direction);
  if (!frame) return { run, moved: false, shift: null, collected: null };

  const collected = frame.cell === run.pickup.cell ? run.pickup.value : null;
  const next = {
    ...run,
    frame,
    phase: 'present',
    stepsLeft: run.stepsLeft - 1 + (collected ?? 0),
    moves: run.moves + 1,
    collected: run.collected + (collected === null ? 0 : 1),
    pickup: collected === null ? run.pickup : null,
  };
  return { run: next, moved: true, shift: wallShiftAt(board, frame.cell, run.frame.present), collected };
}

/** Return only the nine slots around the player, including empty slots at the rim. */
export function viewWindow(board, run) {
  const origin = coordinates(board, run.frame.cell);
  const rows = Array.from({ length: 3 }, (_, row) => Array.from({ length: 3 }, (_, column) => {
    const at = [origin[0] + column - 1, origin[1] + row - 1];
    if (at.some((coordinate) => coordinate < 0 || coordinate >= board.size)) return null;
    const cell = cellIndex(board, at);
    const exits = Object.keys(directions).filter((direction) =>
      passageAt(board, { ...run.frame, cell }, run.phase, direction));
    return {
      at,
      exits,
      pickup: run.pickup?.cell === cell ? run.pickup.value : null,
      plate: board.plates.get(cell) ?? null,
      occupant: cell === run.frame.cell
        ? 'player'
        : run.phase === 'past' && cell === run.frame.previousCell ? 'trace' : null,
      shift: wallShiftAt(board, cell, run.frame.present),
    };
  }));
  return { origin, rows };
}

/** Show fixed barriers, the player, and one target without disclosing either wall frame. */
export function overviewOf(board, run) {
  return {
    size: board.size,
    player: coordinates(board, run.frame.cell),
    pickup: run.pickup && {
      at: coordinates(board, run.pickup.cell),
      value: run.pickup.value,
    },
    cells: board.exits.map((exits, cell) => ({
      at: coordinates(board, cell),
      barriers: Object.keys(directions).filter((direction) => !exits[direction]),
    })),
  };
}
