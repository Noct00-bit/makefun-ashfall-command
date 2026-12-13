// Enemy brain: a 2-ply alpha-beta search over (move tile x target) scored by
// expected damage, kill value, cover and the heroes' best reply. The chosen
// plan is published as the unit's INTENT so the player can play around it.

import { movementRangeDijkstra, hasLineOfSight, manhattan, terrainAt, key } from './grid-pathfinding-line-of-sight.js';
import { forecastAttack } from './combat-forecast-cover-flank.js';

function scorePosition(state, unit, tile) {
  const t = terrainAt(state.rows, tile.x, tile.y);
  let s = t.cover * 0.22;
  if (state.rows[tile.y][tile.x] === '^') s += 3;
  if (state.rows[tile.y][tile.x] === '*') s -= 9;
  if (state.rows[tile.y][tile.x] === '~') s -= 2;
  return s;
}

// Best hero reply damage against a tile — the minimizing ply of the search.
function heroReplyThreat(state, enemy, tile) {
  let worst = 0;
  const ghost = { ...enemy, x: tile.x, y: tile.y };
  for (const hero of state.units) {
    if (hero.side !== 'hero' || hero.hp <= 0) continue;
    const reach = hero.move + hero.range;
    if (manhattan(hero, tile) > reach) continue;
    const f = forecastAttack(state, hero, ghost, null);
    worst = Math.max(worst, f.expected);
  }
  return worst;
}

export function enemyIntentAlphaBetaSearch(state, enemy) {
  const heroes = state.units.filter(u => u.side === 'hero' && u.hp > 0);
  if (!heroes.length) return null;
  const movePts = enemy.rooted ? 0 : enemy.move;
  const range = movementRangeDijkstra(state.rows, state.units, enemy, movePts);
  let best = null;
  let alpha = -Infinity;
  const beta = Infinity;
  for (const tile of range.values()) {
    const posScore = scorePosition(state, enemy, tile);
    // Option: move only (advance toward the nearest hero).
    const nearest = Math.min(...heroes.map(h => manhattan(tile, h)));
    let value = posScore - nearest * 1.1;
    let plan = { tile, target: null, expected: 0, label: 'advance' };
    for (const hero of heroes) {
      if (manhattan(tile, hero) > enemy.range) continue;
      if (!hasLineOfSight(state.rows, tile, hero)) continue;
      const ghost = { ...enemy, x: tile.x, y: tile.y };
      const f = forecastAttack(state, ghost, hero, null);
      let v = posScore + f.expected * 2.2;
      if (f.lethal) v += 40;
      else if (f.maybeLethal) v += 16;
      if (hero.hp <= 12) v += 6; // finish wounded heroes
      if (enemy.type === 'hexer' && !hero.curse) v += 5;
      // Minimizing ply with alpha-beta cutoff: heroes punish exposed tiles.
      const reply = heroReplyThreat(state, enemy, tile);
      v -= reply * 0.85;
      if (v > value) {
        value = v;
        plan = { tile, target: hero, expected: Math.round(f.expected), hit: f.hit,
          label: enemy.type === 'hexer' ? 'hex' : 'attack' };
      }
      if (value > alpha) alpha = value;
      if (alpha >= beta) break;
    }
    if (!best || value > best.value) best = { ...plan, value };
  }
  if (best && best.target) {
    best.text = `${enemy.name} → ${best.target.name} · ~${best.expected} dmg · ${best.hit}%`;
  } else if (best) {
    best.text = `${enemy.name} advances`;
  }
  return best;
}

export function refreshAllEnemyIntents(state) {
  for (const u of state.units) {
    if (u.side === 'enemy' && u.hp > 0) u.intent = enemyIntentAlphaBetaSearch(state, u);
  }
}

export { key };
