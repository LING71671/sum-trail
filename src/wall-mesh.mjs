/** Clip the centerline before adding the thickness and cap of a wall. */
export function clipWallLine([x, y, a, b], [left, top, right, bottom]) {
  if (x === a) {
    if (x < left || x > right) return null;
    const start = Math.max(y, top);
    const end = Math.min(b, bottom);
    return end > start ? [x, start, x, end] : null;
  }
  if (y < top || y > bottom) return null;
  const start = Math.max(x, left);
  const end = Math.min(a, right);
  return end > start ? [start, y, end, y] : null;
}

/**
 * Trace the exposed faces of a same-height wall footprint. Grid boundaries
 * between overlapping strips are internal, so they never get an end face.
 */
export function wallFootprint(lines, tileSize, halfWidth = 6) {
  const boxes = lines.map(([x, y, a, b]) => [
    Math.min(x, a) * tileSize - halfWidth,
    Math.min(y, b) * tileSize - halfWidth,
    Math.max(x, a) * tileSize + halfWidth,
    Math.max(y, b) * tileSize + halfWidth,
  ]);
  const xs = [...new Set(boxes.flatMap(([left, , right]) => [left, right]))].sort((a, b) => a - b);
  const ys = [...new Set(boxes.flatMap(([, top, , bottom]) => [top, bottom]))].sort((a, b) => a - b);
  const occupied = ys.slice(0, -1).map((top, row) => xs.slice(0, -1).map((left, column) => {
    const x = (left + xs[column + 1]) / 2;
    const y = (top + ys[row + 1]) / 2;
    return boxes.some(([x0, y0, x1, y1]) => x > x0 && x < x1 && y > y0 && y < y1);
  }));

  const sides = { top: [], right: [], bottom: [], left: [] };
  for (let row = 0; row < occupied.length; row++) {
    for (let column = 0; column < occupied[row].length; column++) {
      if (!occupied[row][column]) continue;
      const [left, top, right, bottom] = [xs[column], ys[row], xs[column + 1], ys[row + 1]];
      if (!occupied[row - 1]?.[column]) sides.top.push([left, top, right, top]);
      if (!occupied[row][column + 1]) sides.right.push([right, top, right, bottom]);
      if (!occupied[row + 1]?.[column]) sides.bottom.push([left, bottom, right, bottom]);
      if (!occupied[row][column - 1]) sides.left.push([left, top, left, bottom]);
    }
  }
  return { boxes, sides, bounds: [xs[0], ys[0], xs.at(-1), ys.at(-1)] };
}
