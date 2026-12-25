import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { load, namedTrip, randomTrip, search } from "../src/lib/street-map.ts";

const graph = load(JSON.parse(readFileSync("public/data/adelaide.json", "utf8")));

for (const [from, to, metres] of [
  ["Victoria Square", "Rundle Mall", 860],
  ["Hindmarsh Square", "Victoria Square", 1140],
] as const) {
  test(`Dijkstra and A* agree on ${from} to ${to}, and A* checks fewer corners`, () => {
    const trip = namedTrip(graph, from, to);
    const dijkstra = search(graph, "dijkstra", trip.from, trip.to);
    const astar = search(graph, "astar", trip.from, trip.to);
    assert.ok(Math.abs(dijkstra.dist - astar.dist) < 1e-6);
    assert.equal(Math.round(astar.dist), metres);
    assert.ok(astar.order.length < dijkstra.order.length);
  });
}

test("a surprise trip always has a route, the same length by both", () => {
  for (let i = 0; i < 20; i++) {
    const { from, to } = randomTrip(graph);
    const dijkstra = search(graph, "dijkstra", from, to);
    assert.ok(dijkstra.path);
    assert.ok(Math.abs(dijkstra.dist - search(graph, "astar", from, to).dist) < 1e-6);
  }
});
