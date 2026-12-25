/* A small A* search for "What I can do": the shortest way across a grid of
   squares, four directions, around whatever walls the visitor draws. */
export const COLUMNS = 20;
export const ROWS = 8;
export const START = 4 * COLUMNS + 1;
export const FINISH = 4 * COLUMNS + 18;

const at = (n: number) => [n % COLUMNS, Math.floor(n / COLUMNS)];
/** Steps left if nothing were in the way: never too many, so the first way found is the shortest. */
function guess(n: number) {
  const [x, y] = at(n);
  const [fx, fy] = at(FINISH);
  return Math.abs(x - fx) + Math.abs(y - fy);
}

export function findWay(walls: ReadonlySet<number>) {
  const steps = new Map([[START, 0]]);
  const from = new Map<number, number>();
  const checked = new Set<number>();
  const open = [START];
  while (open.length && !checked.has(FINISH)) {
    open.sort((a, b) => steps.get(a)! + guess(a) - steps.get(b)! - guess(b));
    const n = open.shift()!;
    if (checked.has(n)) continue;
    checked.add(n);
    const [x, y] = at(n);
    for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      const next = ny * COLUMNS + nx;
      if (nx < 0 || ny < 0 || nx >= COLUMNS || ny >= ROWS || walls.has(next) || checked.has(next)) continue;
      const g = steps.get(n)! + 1;
      if (g >= (steps.get(next) ?? Infinity)) continue;
      steps.set(next, g);
      from.set(next, n);
      open.push(next);
    }
  }
  const way: number[] = [];
  if (checked.has(FINISH)) for (let n: number | undefined = FINISH; n !== undefined; n = from.get(n)) way.unshift(n);
  return { way, checked };
}
