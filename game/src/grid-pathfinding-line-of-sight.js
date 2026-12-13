// Grid math: Dijkstra movement ranges with terrain costs, Bresenham sight-lines,
// flanking checks. Pure functions over the map rows — no game state in here.

import { GRID_W, GRID_H, TERRAIN } from './config-maps-classes-abilities.js';

export const key = (x, y) => x + ',' + y;
export const inGrid = (x, y) => x >= 0 && y >= 0 && x < GRID_W && y < GRID_H;
export const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const terrainAt = (rows, x, y) => TERRAIN[rows[y][x]];
export const tileChar = (rows, x, y) => rows[y][x];

export function unitAt(units, x, y) {
  return units.find(u => u.hp > 0 && u.x === x && u.y === y) || null;
}

// Dijkstra over terrain costs. Returns Map key -> {x, y, cost, prev} for every
// tile the unit can reach this turn; occupied tiles block, allies can be
// passed through but not stopped on.
export function movementRangeDijkstra(rows, units, unit, movePoints) {
  const dist = new Map();
  const start = { x: unit.x, y: unit.y, cost: 0, prev: null };
  dist.set(key(unit.x, unit.y), start);
  const queue = [start];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inGrid(x, y)) continue;
      const t = terrainAt(rows, x, y);
      if (t.cost >= 99) continue;
      const occ = unitAt(units, x, y);
      if (occ && occ.side !== unit.side) continue;
      const cost = cur.cost + t.cost;
      if (cost > movePoints) continue;
      const k = key(x, y);
      if (!dist.has(k) || dist.get(k).cost > cost) {
        const node = { x, y, cost, prev: cur };
        dist.set(k, node);
        queue.push(node);
      }
    }
  }
  for (const [k, node] of dist) {
    const occ = unitAt(units, node.x, node.y);
    if (occ && occ !== unit) dist.delete(k);
  }
  return dist;
}

export function pathToTile(rangeMap, x, y) {
  const path = [];
  let node = rangeMap.get(key(x, y));
  while (node) { path.unshift({ x: node.x, y: node.y }); node = node.prev; }
  return path;
}

// Bresenham line; ruin walls between the endpoints block sight.
export function hasLineOfSight(rows, a, b) {
  let x0 = a.x, y0 = a.y;
  const dx = Math.abs(b.x - x0), dy = -Math.abs(b.y - y0);
  const sx = x0 < b.x ? 1 : -1, sy = y0 < b.y ? 1 : -1;
  let err = dx + dy;
  while (true) {
    if (!(x0 === a.x && y0 === a.y) && !(x0 === b.x && y0 === b.y)) {
      if (tileChar(rows, x0, y0) === '#') return false;
    }
    if (x0 === b.x && y0 === b.y) return true;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}

// Every tile within weapon range + sight, for the red range outline.
export function attackRangeTiles(rows, unit, range) {
  const tiles = [];
  for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) {
    if (manhattan(unit, { x, y }) <= range && hasLineOfSight(rows, unit, { x, y })) tiles.push({ x, y });
  }
  return tiles;
}

// Flanked: an ally of the attacker stands on the opposite side of the target,
// or the attacker is adjacent behind the target's facing. Shown as FLANK +15%.
export function isFlanking(units, attacker, target) {
  if (manhattan(attacker, target) !== 1) return false;
  const ox = target.x + (target.x - attacker.x);
  const oy = target.y + (target.y - attacker.y);
  const pincer = unitAt(units, ox, oy);
  if (pincer && pincer.side === attacker.side) return true;
  const behind = attacker.x === target.x - target.facing;
  return behind && Math.abs(attacker.y - target.y) <= 1;
}

export function coverOf(rows, unit) {
  return terrainAt(rows, unit.x, unit.y).cover;
}
export function onHighGround(rows, unit) {
  return tileChar(rows, unit.x, unit.y) === '^';
}
