// Combat forecast: the exact hit math the player sees before committing.
// Every modifier is named so a miss can explain itself in the battle log.

import { coverOf, onHighGround, isFlanking, manhattan } from './grid-pathfinding-line-of-sight.js';

export function forecastAttack(state, attacker, target, ability) {
  const rows = state.rows;
  const dmg = ability && ability.dmg ? ability.dmg : attacker.dmg;
  const parts = [{ label: 'Base', value: 85 }];
  let hit = 85;
  const cover = ability && ability.ignoreCover ? 0 : coverOf(rows, target);
  if (cover) { hit -= cover; parts.push({ label: 'Pine cover', value: -cover }); }
  if (ability && ability.ignoreCover && coverOf(rows, target)) parts.push({ label: 'Piercing: cover ignored', value: 0 });
  const flank = isFlanking(state.units, attacker, target);
  if (flank) { hit += 15; parts.push({ label: 'FLANK', value: 15 }); }
  const high = onHighGround(rows, attacker) && !onHighGround(rows, target);
  if (high) { hit += 10; parts.push({ label: 'High ground', value: 10 }); }
  if (target.evade) { hit -= target.evade; parts.push({ label: 'Smoke evasion', value: -target.evade }); }
  if (attacker.curse) { hit -= 20; parts.push({ label: 'Hexed', value: -20 }); }
  const dist = manhattan(attacker, target);
  if (dist > 3 && attacker.range > 1) { hit -= (dist - 3) * 5; parts.push({ label: 'Long shot', value: -(dist - 3) * 5 }); }
  hit = Math.max(5, Math.min(100, hit));
  let crit = 10 + (ability && ability.crit ? ability.crit : 0) + (flank ? 15 : 0);
  const bonus = high ? 2 : 0;
  const lo = dmg[0] + bonus, hi = dmg[1] + bonus;
  const expected = Math.round((hit / 100) * ((lo + hi) / 2) * (1 + crit / 200) * 10) / 10;
  return {
    hit, crit, lo, hi, expected, flank, cover, parts,
    lethal: lo >= target.hp + target.shield,
    maybeLethal: hi >= target.hp + target.shield,
  };
}

// Roll one attack and return a log line that says exactly why it hit or missed.
export function resolveAttack(state, attacker, target, ability, rng) {
  const f = forecastAttack(state, attacker, target, ability);
  const roll = 1 + Math.floor(rng() * 100);
  const name = ability ? ability.name : 'Attack';
  if (roll > f.hit) {
    const why = f.parts.filter(p => p.value < 0).map(p => `${p.label} ${p.value}%`).join(', ') || 'bad luck';
    return { hit: false, dmg: 0, crit: false, forecast: f,
      log: `${attacker.name} ${name} MISSED ${target.name} — rolled ${roll} vs ${f.hit}% (${why})` };
  }
  const critRoll = 1 + Math.floor(rng() * 100);
  const crit = critRoll <= f.crit;
  let dmg = f.lo + Math.floor(rng() * (f.hi - f.lo + 1));
  if (crit) dmg = Math.round(dmg * 1.5);
  return { hit: true, dmg, crit, forecast: f,
    log: `${attacker.name} ${name} ${crit ? 'CRIT ' : ''}hit ${target.name} for ${dmg}${f.flank ? ' (flanked!)' : ''}` };
}

export function applyDamage(state, target, dmg, sourceLabel) {
  let left = dmg;
  if (target.shield > 0) {
    const absorbed = Math.min(target.shield, left);
    target.shield -= absorbed;
    left -= absorbed;
    if (absorbed) state.log.push(`${target.name}'s shield absorbed ${absorbed}`);
  }
  target.hp -= left;
  if (target.hp <= 0 && !target.dead) {
    target.dead = true;
    target.hp = 0;
    state.log.push(`${target.name} is defeated${sourceLabel ? ' by ' + sourceLabel : ''}!`);
    state.kills += target.side === 'enemy' ? 1 : 0;
  }
  return left;
}
