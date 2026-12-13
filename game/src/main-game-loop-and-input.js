// Ashfall Command — game state, turn flow, player input, enemy turns,
// campaign progression and screenshot staging. Rendering lives in
// render-board-units-hud.js; rules in config/combat/grid/ai modules.

import { MAPS, HERO_CLASSES, ENEMY_TYPES, ABILITIES, TILE, BOARD_X, BOARD_Y, GRID_W, GRID_H } from './config-maps-classes-abilities.js';
import { movementRangeDijkstra, attackRangeTiles, pathToTile, unitAt, manhattan, hasLineOfSight, key } from './grid-pathfinding-line-of-sight.js';
import { forecastAttack, resolveAttack, applyDamage } from './combat-forecast-cover-flank.js';
import { enemyIntentAlphaBetaSearch, refreshAllEnemyIntents } from './enemy-intent-ai-alpha-beta.js';
import { renderGame, tileCenter } from './render-board-units-hud.js';
import { sfx } from './audio-synth-sfx.js';

const params = new URLSearchParams(location.search);
let seed = Number(params.get('seed') || 20261214);
function rng() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = 1280;
canvas.height = 720;

const state = {
  screen: 'title', mapIndex: 0, rows: MAPS[0].rows, units: [], order: [],
  active: null, round: 1, kills: 0, score: 0, log: [], floaters: [],
  moveTiles: null, attackTiles: null, aoeTiles: null, pathPreview: null,
  hover: null, forecast: null, forecastTarget: null,
  mode: 'move', selectedAbility: null, moveLeft: 0, acted: false,
  busy: false, buttons: [],
};

function makeUnit(kind, type, x, y) {
  const base = kind === 'hero' ? HERO_CLASSES[type] : ENEMY_TYPES[type];
  return {
    side: kind, type, x, y, facing: kind === 'hero' ? 1 : -1,
    name: kind === 'hero' ? base.hero : base.name,
    className: kind === 'hero' ? base.name : base.name,
    hp: base.hp, maxHp: base.hp, move: base.move, range: base.range,
    dmg: base.dmg, speed: base.speed, color: base.color, cloak: base.cloak,
    shape: base.shape, boss: !!base.boss, abilities: base.abilities || null,
    shield: 0, burn: 0, rooted: false, curse: 0, evade: 0, overwatch: false,
    cooldowns: {}, intent: null, dead: false, summoned: false,
  };
}

export function startMap(mapIndex) {
  const map = MAPS[mapIndex];
  state.mapIndex = mapIndex;
  state.rows = map.rows;
  state.units = [
    ...map.heroes.map(([t, x, y]) => makeUnit('hero', t, x, y)),
    ...map.enemies.map(([t, x, y]) => makeUnit('enemy', t, x, y)),
  ];
  state.order = [...state.units].sort((a, b) => (b.speed + rng() * 3) - (a.speed + rng() * 3));
  state.round = 1;
  state.kills = 0;
  state.log = [`${map.name} — ${map.goal}`, 'Turn order is by speed. Red ! shows enemy intent.'];
  state.screen = 'battle';
  state.busy = false;
  refreshAllEnemyIntents(state);
  beginTurn(state.order[0]);
}

function floater(unit, text, color, size = 22) {
  const { px, py } = tileCenter(unit.x, unit.y);
  state.floaters.push({ text, color, px, py: py - 44, size, life: 70 });
}

function checkEnd() {
  const enemies = state.units.filter(u => u.side === 'enemy' && u.hp > 0).length;
  const heroes = state.units.filter(u => u.side === 'hero' && u.hp > 0).length;
  if (enemies === 0 || heroes === 0) {
    const win = enemies === 0;
    state.score = state.kills * 100 + heroes * 60 + Math.max(0, 12 - state.round) * 25;
    state.screen = !win ? 'defeat' : state.mapIndex === MAPS.length - 1 ? 'campaign' : 'victory';
    state.busy = false;
    if (win) sfx.win(); else sfx.lose();
    return true;
  }
  return false;
}

function refreshOverlays() {
  const u = state.active;
  state.moveTiles = null;
  state.attackTiles = null;
  state.aoeTiles = null;
  state.pathPreview = null;
  if (!u || u.side !== 'hero' || state.screen !== 'battle') return;
  if (state.moveLeft > 0 && !u.rooted) {
    state.moveTiles = movementRangeDijkstra(state.rows, state.units, u, state.moveLeft);
  }
  if (!state.acted) {
    const range = state.mode === 'ability' && state.selectedAbility
      ? ABILITIES[state.selectedAbility].range : u.range;
    state.attackTiles = attackRangeTiles(state.rows, u, range);
  }
}

function beginTurn(unit) {
  state.active = unit;
  state.mode = 'move';
  state.selectedAbility = null;
  state.forecast = null;
  state.forecastTarget = null;
  state.acted = false;
  state.moveLeft = unit.rooted ? 0 : unit.move;
  unit.overwatch = false;
  unit.evade = 0;
  for (const id of Object.keys(unit.cooldowns)) {
    if (unit.cooldowns[id] > 0) unit.cooldowns[id]--;
  }
  if (unit.burn > 0) {
    state.log.push(`${unit.name} burns for ${unit.burn}`);
    floater(unit, `-${unit.burn} BURN`, '#f0653a');
    applyDamage(state, unit, unit.burn, 'fire');
    unit.burn = Math.max(0, unit.burn - 2);
    if (checkEnd()) return;
    if (unit.hp <= 0) { advanceTurn(); return; }
  }
  if (unit.curse > 0) unit.curse--;
  refreshAllEnemyIntents(state);
  refreshOverlays();
  sfx.turn();
  if (unit.side === 'enemy' && state.screen === 'battle' && !state.staged) {
    state.busy = true;
    setTimeout(() => enemyTakeTurn(unit), 650);
  }
}

function advanceTurn() {
  if (checkEnd()) return;
  const alive = state.order.filter(u => u.hp > 0);
  const idx = alive.indexOf(state.active);
  const next = alive[(idx + 1) % alive.length];
  if (idx === alive.length - 1) state.round++;
  beginTurn(next);
}

export function endTurn() {
  const u = state.active;
  if (!u || state.busy) return;
  if (state.rows[u.y][u.x] === '*') {
    state.log.push(`${u.name} ends on an ember vent: 4 burn damage`);
    floater(u, '-4 VENT', '#f0653a');
    applyDamage(state, u, 4, 'the vent');
  }
  u.rooted = false;
  refreshAllEnemyIntents(state);
  advanceTurn();
}

function overwatchReactions(mover) {
  for (const watcher of state.units) {
    if (!watcher.overwatch || watcher.hp <= 0 || watcher.side === mover.side) continue;
    if (manhattan(watcher, mover) > watcher.range) continue;
    if (!hasLineOfSight(state.rows, watcher, mover)) continue;
    watcher.overwatch = false;
    const result = resolveAttack(state, watcher, mover, null, rng);
    state.log.push(`OVERWATCH: ${result.log}`);
    if (result.hit) {
      applyDamage(state, mover, result.dmg, watcher.name);
      floater(mover, `-${result.dmg}`, '#ffe45e');
      sfx.hit();
    } else { floater(mover, 'MISS', '#cbd5e1'); sfx.miss(); }
    if (checkEnd()) return true;
  }
  return false;
}

function moveUnitAlongPath(unit, path, done) {
  state.busy = true;
  let i = 1;
  const step = () => {
    if (i >= path.length || unit.hp <= 0) {
      state.busy = false;
      refreshAllEnemyIntents(state);
      refreshOverlays();
      if (done) done();
      return;
    }
    unit.facing = path[i].x > unit.x ? 1 : path[i].x < unit.x ? -1 : unit.facing;
    unit.x = path[i].x;
    unit.y = path[i].y;
    i++;
    sfx.move();
    if (overwatchReactions(unit)) { state.busy = false; return; }
    setTimeout(step, 130);
  };
  step();
}

function pushTarget(attacker, target, tiles) {
  const dx = Math.sign(target.x - attacker.x);
  const dy = Math.sign(target.y - attacker.y);
  let pushed = 0;
  for (let i = 0; i < tiles; i++) {
    const nx = target.x + dx, ny = target.y + dy;
    if (nx < 0 || ny < 0 || nx >= GRID_W || ny >= GRID_H) break;
    const ch = state.rows[ny][nx];
    if (ch === '#' || unitAt(state.units, nx, ny)) {
      state.log.push(`${target.name} slams into ${ch === '#' ? 'a ruin wall' : 'another unit'}: +4`);
      applyDamage(state, target, 4, 'the slam');
      floater(target, '-4 SLAM', '#ffd23f');
      break;
    }
    target.x = nx; target.y = ny; pushed++;
    if (ch === '*' || ch === '~') {
      state.log.push(`${target.name} is shoved into ${ch === '*' ? 'an ember vent' : 'the river'}: +4`);
      applyDamage(state, target, 4, 'the hazard');
      floater(target, '-4 HAZARD', '#f0653a');
      break;
    }
  }
  if (pushed) state.log.push(`${target.name} pushed ${pushed} tile${pushed > 1 ? 's' : ''}`);
}

export function executeAbilityOrAttack(attacker, target, abilityId) {
  const ability = abilityId ? ABILITIES[abilityId] : null;
  state.acted = true;
  if (abilityId) attacker.cooldowns[abilityId] = ability.cd + 1;
  if (ability && ability.heal) {
    target.hp = Math.min(target.maxHp, target.hp + ability.heal);
    state.log.push(`${attacker.name} Mend heals ${target.name} for ${ability.heal}`);
    floater(target, `+${ability.heal}`, '#4ade80');
    sfx.heal();
  } else if (ability && ability.shield && ability.ally) {
    target.shield += ability.shield;
    state.log.push(`${attacker.name} Aegis Shield: ${target.name} +${ability.shield} shield`);
    floater(target, `+${ability.shield} SHIELD`, '#7dd3fc', 17);
    sfx.shield();
  } else if (ability && ability.aoe) {
    sfx.fire();
    const victims = state.units.filter(u => u.side !== attacker.side && u.hp > 0 &&
      Math.abs(u.x - target.x) <= 1 && Math.abs(u.y - target.y) <= 1);
    state.log.push(`${attacker.name} Ember Nova blasts ${victims.length} enemies`);
    for (const v of victims) {
      const result = resolveAttack(state, attacker, v, ability, rng);
      state.log.push(result.log);
      if (result.hit) {
        applyDamage(state, v, result.dmg, attacker.name);
        v.burn = Math.max(v.burn, ability.burn);
        floater(v, `-${result.dmg} BURN`, '#f0653a');
      } else floater(v, 'MISS', '#cbd5e1');
    }
  } else {
    if (ability && ability.dash) {
      const spots = [[1, 0], [-1, 0], [0, 1], [0, -1]]
        .map(([dx, dy]) => ({ x: target.x + dx, y: target.y + dy }))
        .filter(p => p.x >= 0 && p.y >= 0 && p.x < GRID_W && p.y < GRID_H &&
          state.rows[p.y][p.x] !== '#' && !unitAt(state.units, p.x, p.y))
        .sort((a, b) => manhattan(attacker, a) - manhattan(attacker, b));
      if (spots.length) { attacker.x = spots[0].x; attacker.y = spots[0].y; }
      state.log.push(`${attacker.name} dashes behind ${target.name}!`);
    }
    const result = resolveAttack(state, attacker, target, ability, rng);
    state.log.push(result.log);
    if (result.hit) {
      applyDamage(state, target, result.dmg, attacker.name);
      floater(target, result.crit ? `CRIT -${result.dmg}` : `-${result.dmg}`, result.crit ? '#ffd23f' : '#ffffff', result.crit ? 28 : 22);
      if (result.crit) sfx.crit(); else sfx.hit();
      if (target.hp > 0 && ability) {
        if (ability.push) pushTarget(attacker, target, ability.push);
        if (ability.root) { target.rooted = true; state.log.push(`${target.name} is ROOTED — no move next turn`); }
        if (ability.burn) { target.burn = Math.max(target.burn, ability.burn); state.log.push(`${target.name} is burning (${ability.burn}/turn)`); }
      }
      if (target.hp <= 0) sfx.death();
    } else {
      floater(target, 'MISS', '#cbd5e1');
      sfx.miss();
    }
  }
  state.mode = 'move';
  state.selectedAbility = null;
  state.forecast = null;
  state.forecastTarget = null;
  refreshAllEnemyIntents(state);
  refreshOverlays();
  checkEnd();
}

function useSelfAbility(attacker, abilityId) {
  const ability = ABILITIES[abilityId];
  state.acted = true;
  attacker.cooldowns[abilityId] = ability.cd + 1;
  if (ability.shield) {
    attacker.shield += ability.shield;
    attacker.overwatch = true;
    state.log.push(`${attacker.name} Bulwark Guard: +${ability.shield} shield + overwatch`);
    floater(attacker, `+${ability.shield} SHIELD`, '#7dd3fc', 17);
    sfx.shield();
  }
  if (ability.evade) {
    attacker.evade = ability.evade;
    state.log.push(`${attacker.name} Smoke Veil: +${ability.evade}% evasion`);
    floater(attacker, 'SMOKE +35%', '#cbd5e1', 17);
  }
  state.selectedAbility = null;
  state.mode = 'move';
  refreshOverlays();
}

function enemyTakeTurn(enemy) {
  if (state.screen !== 'battle' || enemy.hp <= 0) { state.busy = false; return; }
  const plan = enemyIntentAlphaBetaSearch(state, enemy) || enemy.intent;
  const finish = () => {
    state.busy = false;
    if (checkEnd()) return;
    setTimeout(() => endTurn(), 350);
  };
  const act = () => {
    if (enemy.hp <= 0) return finish();
    // Ash Tyrant: summon once at half health, slam when heroes cluster.
    if (enemy.boss && !enemy.summoned && enemy.hp <= enemy.maxHp / 2) {
      enemy.summoned = true;
      let spawned = 0;
      for (const [dx, dy] of [[-1, 0], [0, -1], [0, 1], [1, 0]]) {
        const x = enemy.x + dx, y = enemy.y + dy;
        if (spawned >= 2) break;
        if (x < 0 || y < 0 || x >= GRID_W || y >= GRID_H) continue;
        if (state.rows[y][x] === '#' || unitAt(state.units, x, y)) continue;
        const s = makeUnit('enemy', 'stinger', x, y);
        state.units.push(s);
        state.order.splice(state.order.indexOf(enemy) + 1, 0, s);
        spawned++;
      }
      state.log.push(`The Ash Tyrant summons ${spawned} Cinder Stingers!`);
      floater(enemy, 'SUMMON!', '#ffd23f', 26);
      return finish();
    }
    const adjacentHeroes = state.units.filter(u => u.side === 'hero' && u.hp > 0 && manhattan(enemy, u) === 1);
    if (enemy.boss && adjacentHeroes.length >= 2) {
      state.log.push('Ash Tyrant SLAM hits every adjacent hero!');
      for (const h of adjacentHeroes) {
        applyDamage(state, h, 9, 'the slam');
        floater(h, '-9 SLAM', '#ffd23f');
      }
      sfx.crit();
      return finish();
    }
    let target = plan && plan.target && plan.target.hp > 0 ? plan.target : null;
    if (!target || manhattan(enemy, target) > enemy.range || !hasLineOfSight(state.rows, enemy, target)) {
      const inRange = state.units.filter(u => u.side === 'hero' && u.hp > 0 &&
        manhattan(enemy, u) <= enemy.range && hasLineOfSight(state.rows, enemy, u));
      target = inRange.sort((a, b) => a.hp - b.hp)[0] || null;
    }
    if (target) {
      state.acted = true;
      const result = resolveAttack(state, enemy, target, null, rng);
      state.log.push(result.log);
      if (result.hit) {
        applyDamage(state, target, result.dmg, enemy.name);
        floater(target, `-${result.dmg}`, '#f87171');
        if (enemy.type === 'hexer' && target.hp > 0) {
          target.curse = 2;
          state.log.push(`${target.name} is HEXED: -20% hit for 2 turns`);
        }
        if (target.hp <= 0) sfx.death(); else sfx.hit();
      } else { floater(target, 'MISS', '#cbd5e1'); sfx.miss(); }
    } else {
      state.log.push(`${enemy.name} advances toward your line`);
    }
    finish();
  };
  if (plan && plan.tile && (plan.tile.x !== enemy.x || plan.tile.y !== enemy.y)) {
    const range = movementRangeDijkstra(state.rows, state.units, enemy, enemy.rooted ? 0 : enemy.move);
    const path = pathToTile(range, plan.tile.x, plan.tile.y);
    if (path.length > 1) { moveUnitAlongPath(enemy, path, () => setTimeout(act, 200)); return; }
  }
  setTimeout(act, 250);
}

// ---- player input -------------------------------------------------------

function tileFromEvent(e) {
  const rect = canvas.getBoundingClientRect();
  const px = (e.clientX - rect.left) * (1280 / rect.width);
  const py = (e.clientY - rect.top) * (720 / rect.height);
  const x = Math.floor((px - BOARD_X) / TILE);
  const y = Math.floor((py - BOARD_Y) / TILE);
  return { px, py, x, y, inBoard: x >= 0 && y >= 0 && x < GRID_W && y < GRID_H };
}

function updateHover(tile) {
  state.hover = tile.inBoard ? { x: tile.x, y: tile.y } : null;
  state.forecast = null;
  state.forecastTarget = null;
  state.aoeTiles = null;
  state.pathPreview = null;
  const u = state.active;
  if (!tile.inBoard || !u || u.side !== 'hero' || state.busy) return;
  if (state.moveTiles && state.mode === 'move' && state.moveTiles.has(key(tile.x, tile.y))) {
    state.pathPreview = pathToTile(state.moveTiles, tile.x, tile.y);
  }
  if (state.acted) return;
  const ability = state.selectedAbility ? ABILITIES[state.selectedAbility] : null;
  const range = ability ? ability.range : u.range;
  const target = unitAt(state.units, tile.x, tile.y);
  if (ability && ability.aoe && manhattan(u, tile) <= range) {
    state.aoeTiles = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const x = tile.x + dx, y = tile.y + dy;
      if (x >= 0 && y >= 0 && x < GRID_W && y < GRID_H) state.aoeTiles.push({ x, y });
    }
  }
  if (target && target.side === 'enemy' && manhattan(u, target) <= range &&
      hasLineOfSight(state.rows, u, target) && !(ability && ability.ally)) {
    state.forecast = forecastAttack(state, u, target, ability);
    state.forecastTarget = target;
  }
}

function handleButton(id) {
  if (id === 'start') { sfx.select(); startMap(0); return; }
  if (id === 'next') {
    sfx.select();
    if (state.screen === 'victory') startMap(state.mapIndex + 1);
    else if (state.screen === 'campaign') startMap(0);
    else startMap(state.mapIndex);
    return;
  }
  const u = state.active;
  if (!u || u.side !== 'hero' || state.busy) return;
  if (id === 'endturn') { endTurn(); return; }
  if (state.acted) return;
  if (id === 'attack') { state.mode = 'attack'; state.selectedAbility = null; sfx.select(); refreshOverlays(); }
  if (id === 'overwatch') {
    state.acted = true;
    u.overwatch = true;
    state.log.push(`${u.name} on OVERWATCH — fires at the first enemy that moves in range`);
    floater(u, 'OVERWATCH', '#ffe45e', 17);
    refreshOverlays();
  }
  if (id.startsWith('ability:')) {
    const abilityId = id.slice(8);
    const ability = ABILITIES[abilityId];
    if (ability.self) useSelfAbility(u, abilityId);
    else {
      state.mode = 'ability';
      state.selectedAbility = state.selectedAbility === abilityId ? null : abilityId;
      if (!state.selectedAbility) state.mode = 'move';
      sfx.select();
      refreshOverlays();
    }
  }
}

canvas.addEventListener('mousemove', e => updateHover(tileFromEvent(e)));
canvas.addEventListener('contextmenu', e => {
  e.preventDefault();
  state.mode = 'move';
  state.selectedAbility = null;
  refreshOverlays();
});
canvas.addEventListener('click', e => {
  const tile = tileFromEvent(e);
  for (const b of state.buttons) {
    if (!b.disabled && tile.px >= b.x && tile.px <= b.x + b.w && tile.py >= b.y && tile.py <= b.y + b.h) {
      handleButton(b.id);
      return;
    }
  }
  const u = state.active;
  if (!tile.inBoard || !u || u.side !== 'hero' || state.busy || state.screen !== 'battle') return;
  const target = unitAt(state.units, tile.x, tile.y);
  const ability = state.selectedAbility ? ABILITIES[state.selectedAbility] : null;
  if (!state.acted && ability && ability.aoe && manhattan(u, tile) <= ability.range) {
    executeAbilityOrAttack(u, { x: tile.x, y: tile.y, name: 'the blast zone', side: 'enemy' }, state.selectedAbility);
    return;
  }
  if (!state.acted && target && target !== u) {
    const range = ability ? ability.range : u.range;
    const wantsAlly = ability && ability.ally;
    if (manhattan(u, target) <= range && hasLineOfSight(state.rows, u, target) &&
        (wantsAlly ? target.side === 'hero' : target.side === 'enemy')) {
      executeAbilityOrAttack(u, target, state.selectedAbility);
      return;
    }
  }
  if (!state.acted && ability && ability.ally && target === u) {
    executeAbilityOrAttack(u, u, state.selectedAbility);
    return;
  }
  if (state.moveTiles && state.moveTiles.has(key(tile.x, tile.y))) {
    const node = state.moveTiles.get(key(tile.x, tile.y));
    if (node.cost === 0) return;
    const path = pathToTile(state.moveTiles, tile.x, tile.y);
    state.moveLeft -= node.cost;
    state.pathPreview = null;
    moveUnitAlongPath(u, path, () => {
      state.log.push(`${u.name} moves to ${state.rows[u.y][u.x] === 'T' ? 'pine cover (-25% to be hit)' : state.rows[u.y][u.x] === '^' ? 'high ridge (+10% hit)' : 'new ground'}`);
    });
  }
});

window.addEventListener('keydown', e => {
  if (e.code === 'Space' || e.code === 'Enter') {
    e.preventDefault();
    if (state.screen === 'title') handleButton('start');
    else if (state.screen !== 'battle') handleButton('next');
    else if (state.active && state.active.side === 'hero' && !state.busy) endTurn();
  }
  const u = state.active;
  if (!u || u.side !== 'hero' || state.busy || state.screen !== 'battle') return;
  if (e.key === 'a' || e.key === 'A') handleButton('attack');
  if (e.key === 'o' || e.key === 'O') handleButton('overwatch');
  if (e.key === '1' && u.abilities) handleButton('ability:' + u.abilities[0]);
  if (e.key === '2' && u.abilities) handleButton('ability:' + u.abilities[1]);
  if (e.key === 'r' || e.key === 'R') startMap(state.mapIndex);
});

// ---- screenshot staging: real game states, posed for the camera --------

function stageShot(name) {
  state.staged = true;
  if (name === 'cover' || name === 'forecast' || name === 'intent') {
    startMap(1);
    const byName = n => state.units.find(u => u.name === n);
    const place = (n, x, y, hp) => { const u = byName(n); u.x = x; u.y = y; if (hp) u.hp = hp; return u; };
    place('Kael', 3, 4, 31);
    place('Mira', 2, 1, 25);
    place('Sora', 1, 6, 20);
    place('Ilan', 2, 5, 27);
    place('Fen', 4, 6, 24);
    const enemies = state.units.filter(u => u.side === 'enemy');
    const spots = [[6, 3, 38], [3, 3, 17], [5, 6, 15], [4, 4, 26], [9, 2, 21], [8, 1, 19]];
    enemies.forEach((en, i) => { en.x = spots[i][0]; en.y = spots[i][1]; en.hp = spots[i][2]; });
    state.round = 3;
    state.kills = 1;
    state.log = [
      'Fen Dash Strike CRIT Cinder Stinger for 16 (flanked!)',
      'Hexer MISSED Mira — rolled 81 vs 60% (Pine cover -25%)',
      'Kael Shield Bash pushed Ash Brute into the vent: +4',
      'Enemy intent updated — red arrows show their targets',
    ];
    refreshAllEnemyIntents(state);
    if (name === 'cover') {
      const mira = byName('Mira');
      state.active = mira;
      state.moveLeft = mira.move;
      state.acted = false;
      state.mode = 'attack';
      refreshOverlays();
      const hexer = enemies[1];
      state.hover = { x: hexer.x, y: hexer.y };
      state.forecast = forecastAttack(state, mira, hexer, null);
      state.forecastTarget = hexer;
    } else if (name === 'forecast') {
      const sora = byName('Sora');
      sora.x = 4; sora.y = 5;
      enemies[3].x = 6; enemies[3].y = 4;
      enemies[2].x = 7; enemies[2].y = 5;
      refreshAllEnemyIntents(state);
      state.active = sora;
      state.moveLeft = sora.move;
      state.acted = false;
      state.mode = 'ability';
      state.selectedAbility = 'emberNova';
      refreshOverlays();
      state.hover = { x: 6, y: 4 };
      state.aoeTiles = [];
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) state.aoeTiles.push({ x: 6 + dx, y: 4 + dy });
      state.forecast = forecastAttack(state, sora, enemies[3], ABILITIES.emberNova);
      state.forecastTarget = enemies[3];
      state.log.push('Sora aims Ember Nova — 3x3 blast hits 3 enemies, sets them burning');
    } else {
      const brute = enemies[3];
      state.active = brute;
      state.moveLeft = brute.move;
      state.acted = false;
      byName('Mira').overwatch = true;
      state.log.push('Mira on OVERWATCH — fires at the first enemy that moves');
      refreshAllEnemyIntents(state);
      refreshOverlays();
    }
  } else if (name === 'victory') {
    startMap(0);
    state.units.filter(u => u.side === 'enemy').forEach(u => { u.hp = 0; u.dead = true; });
    state.kills = 5;
    state.round = 6;
    checkEnd();
  }
}

const shot = params.get('shot');
if (shot) stageShot(shot);
else startMap(0), state.screen = 'title';

function frame() {
  for (const f of state.floaters) { f.py -= 0.7; f.life--; }
  state.floaters = state.floaters.filter(f => f.life > 0);
  renderGame(ctx, state);
  requestAnimationFrame(frame);
}
frame();
