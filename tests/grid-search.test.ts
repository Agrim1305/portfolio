import assert from "node:assert/strict";
import { test } from "node:test";
import { COLUMNS, findWay, FINISH, ROWS, START } from "../src/lib/grid-search.ts";

const column = (x: number, rows: number[]) => rows.map((y) => y * COLUMNS + x);

test("goes straight across an empty grid", () => {
  const { way } = findWay(new Set());
  assert.equal(way.length - 1, 17);
  assert.deepEqual([way[0], way.at(-1)], [START, FINISH]);
});

test("takes the shortest way round a wall, and never through it", () => {
  // Only the top row is open at column 8: four up and four down.
  const walls = new Set(column(8, [1, 2, 3, 4, 5, 6, 7]));
  const { way } = findWay(walls);
  assert.equal(way.length - 1, 17 + 8);
  assert.ok(way.every((n) => !walls.has(n)));
});

test("says so when there is no way through", () => {
  const { way, checked } = findWay(new Set(column(8, [...Array(ROWS).keys()])));
  assert.deepEqual(way, []);
  assert.ok(!checked.has(FINISH));
});
