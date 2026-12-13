// Rendering: readable grid, distinct class silhouettes, range overlays that
// outline instead of covering, turn-order rail, forecast + intent HUD.

import { GRID_W, GRID_H, TILE, BOARD_X, BOARD_Y, TERRAIN, ABILITIES, MAPS } from './config-maps-classes-abilities.js';
import { forecastAttack } from './combat-forecast-cover-flank.js';

export const tileCenter = (x, y) => ({ px: BOARD_X + x * TILE + TILE / 2, py: BOARD_Y + y * TILE + TILE / 2 });

function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
function text(c, s, x, y, size, color, align = 'left', weight = '700') {
  c.font = `${weight} ${size}px system-ui, sans-serif`;
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.fillStyle = color;
  c.fillText(s, x, y);
}

export function drawTerrainTiles(c, state) {
  for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) {
    const ch = state.rows[y][x];
    const t = TERRAIN[ch];
    const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
    c.fillStyle = (x + y) % 2 ? t.color : t.dark;
    c.fillRect(px, py, TILE, TILE);
    c.strokeStyle = 'rgba(0,0,0,0.35)';
    c.lineWidth = 1;
    c.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
    const { px: cx, py: cy } = tileCenter(x, y);
    if (ch === 'T') { // pine trees = cover you can read at thumbnail size
      for (const [ox, oy, s] of [[-14, 8, 1], [12, 12, 0.8], [0, -12, 0.9]]) {
        c.fillStyle = '#1e3d24';
        c.beginPath();
        c.moveTo(cx + ox, cy + oy - 22 * s);
        c.lineTo(cx + ox - 13 * s, cy + oy + 10 * s);
        c.lineTo(cx + ox + 13 * s, cy + oy + 10 * s);
        c.closePath(); c.fill();
        c.fillStyle = '#5a3d22';
        c.fillRect(cx + ox - 2, cy + oy + 10 * s, 4, 7);
      }
    } else if (ch === '^') {
      c.fillStyle = 'rgba(255,240,200,0.85)';
      c.beginPath();
      c.moveTo(cx, cy - 20); c.lineTo(cx - 20, cy + 16); c.lineTo(cx + 20, cy + 16);
      c.closePath(); c.fill();
      c.fillStyle = '#71623f';
      c.beginPath();
      c.moveTo(cx, cy - 20); c.lineTo(cx + 20, cy + 16); c.lineTo(cx, cy + 16);
      c.closePath(); c.fill();
      text(c, 'HIGH', cx, py + 10, 10, '#fff3d6', 'center', '800');
    } else if (ch === '~') {
      c.strokeStyle = 'rgba(190,235,255,0.8)';
      c.lineWidth = 3;
      for (const oy of [-14, 2, 18]) {
        c.beginPath();
        c.moveTo(px + 8, cy + oy);
        c.quadraticCurveTo(cx - 10, cy + oy - 7, cx, cy + oy);
        c.quadraticCurveTo(cx + 10, cy + oy + 7, px + TILE - 8, cy + oy);
        c.stroke();
      }
    } else if (ch === '#') {
      c.fillStyle = '#8d8378';
      c.fillRect(px + 5, py + 5, TILE - 10, TILE - 10);
      c.fillStyle = '#6b6259';
      c.fillRect(px + 5, py + 22, TILE - 10, 5);
      c.fillRect(px + 5, py + 42, TILE - 10, 5);
      c.fillRect(px + 30, py + 5, 5, TILE - 10);
      text(c, 'WALL', cx, cy, 11, '#f2ead9', 'center', '800');
    } else if (ch === '*') {
      const g = c.createRadialGradient(cx, cy, 2, cx, cy, 30);
      g.addColorStop(0, '#ffd23f');
      g.addColorStop(0.5, '#f0653a');
      g.addColorStop(1, 'rgba(160,40,20,0)');
      c.fillStyle = g;
      c.beginPath(); c.arc(cx, cy, 30, 0, 7); c.fill();
      text(c, 'VENT 4', cx, py + TILE - 10, 10, '#ffe9b0', 'center', '800');
    }
  }
}

// Move range = translucent blue fill + bright edge. Attack range = red
// OUTLINE only, so the board and units under it stay fully readable.
export function drawRangeOverlays(c, state) {
  if (state.moveTiles) {
    for (const t of state.moveTiles.values()) {
      if (t.cost === 0) continue;
      const px = BOARD_X + t.x * TILE, py = BOARD_Y + t.y * TILE;
      c.fillStyle = 'rgba(70,150,255,0.34)';
      c.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      c.strokeStyle = 'rgba(160,210,255,0.95)';
      c.lineWidth = 2;
      c.strokeRect(px + 2, py + 2, TILE - 4, TILE - 4);
      text(c, String(t.cost), px + 11, py + 11, 11, '#eaf6ff', 'center', '800');
    }
  }
  if (state.attackTiles) {
    c.strokeStyle = 'rgba(255,70,60,0.95)';
    c.lineWidth = 3;
    c.setLineDash([7, 5]);
    for (const t of state.attackTiles) {
      c.strokeRect(BOARD_X + t.x * TILE + 3, BOARD_Y + t.y * TILE + 3, TILE - 6, TILE - 6);
    }
    c.setLineDash([]);
  }
  if (state.aoeTiles) {
    for (const t of state.aoeTiles) {
      const px = BOARD_X + t.x * TILE, py = BOARD_Y + t.y * TILE;
      c.fillStyle = 'rgba(255,110,40,0.45)';
      c.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      c.strokeStyle = '#ffb03a';
      c.lineWidth = 3;
      c.strokeRect(px + 2, py + 2, TILE - 4, TILE - 4);
    }
  }
  if (state.hover) {
    c.strokeStyle = '#ffffff';
    c.lineWidth = 3;
    c.strokeRect(BOARD_X + state.hover.x * TILE + 1, BOARD_Y + state.hover.y * TILE + 1, TILE - 2, TILE - 2);
  }
  if (state.pathPreview && state.pathPreview.length > 1) {
    c.strokeStyle = '#ffe45e';
    c.lineWidth = 5;
    c.lineJoin = 'round';
    c.beginPath();
    state.pathPreview.forEach((p, i) => {
      const { px, py } = tileCenter(p.x, p.y);
      if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
    });
    c.stroke();
  }
}

export function drawEnemyIntentArrows(c, state) {
  for (const u of state.units) {
    if (u.side !== 'enemy' || u.hp <= 0 || !u.intent || !u.intent.target) continue;
    const a = tileCenter(u.x, u.y);
    const b = tileCenter(u.intent.target.x, u.intent.target.y);
    c.strokeStyle = 'rgba(255,60,50,0.75)';
    c.lineWidth = 3;
    c.setLineDash([8, 6]);
    c.beginPath(); c.moveTo(a.px, a.py - 18); c.lineTo(b.px, b.py - 18); c.stroke();
    c.setLineDash([]);
    const ang = Math.atan2(b.py - a.py, b.px - a.px);
    c.fillStyle = '#ff3c32';
    c.beginPath();
    c.moveTo(b.px - Math.cos(ang) * 26, b.py - 18 - Math.sin(ang) * 26);
    c.lineTo(b.px - Math.cos(ang - 0.45) * 42, b.py - 18 - Math.sin(ang - 0.45) * 42);
    c.lineTo(b.px - Math.cos(ang + 0.45) * 42, b.py - 18 - Math.sin(ang + 0.45) * 42);
    c.closePath(); c.fill();
  }
}

function drawSilhouette(c, u, cx, cy) {
  const s = u.boss ? 1.25 : 1;
  c.save();
  c.translate(cx, cy);
  c.scale(s, s);
  // cloak / body
  c.fillStyle = u.cloak || '#4a2020';
  c.beginPath();
  c.moveTo(0, -16); c.lineTo(15, 20); c.lineTo(-15, 20);
  c.closePath(); c.fill();
  c.fillStyle = u.color;
  c.beginPath(); c.arc(0, -12, 10, 0, 7); c.fill(); // head
  c.fillStyle = '#1c1410';
  c.beginPath(); c.arc(-3.5, -13, 1.8, 0, 7); c.arc(3.5, -13, 1.8, 0, 7); c.fill();
  c.strokeStyle = u.color;
  c.lineWidth = 4;
  c.lineCap = 'round';
  const f = u.facing || 1;
  if (u.shape === 'shield') {
    c.fillStyle = '#c9d4e0';
    rr(c, f * 8 - 8, -8, 17, 26, 5); c.fill();
    c.strokeStyle = '#7d8a99'; c.lineWidth = 2; c.stroke();
    c.beginPath(); c.moveTo(-f * 10, 2); c.lineTo(-f * 20, -14); c.stroke();
  } else if (u.shape === 'hood') {
    c.fillStyle = u.cloak;
    c.beginPath(); c.arc(0, -14, 13, Math.PI, 0); c.lineTo(13, -4); c.lineTo(-13, -4); c.closePath(); c.fill();
    c.strokeStyle = '#8a5a2b'; c.lineWidth = 3;
    c.beginPath(); c.arc(f * 14, 0, 16, -1.2, 1.2); c.stroke();
    c.strokeStyle = '#e8e2d0'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(f * 20, -14); c.lineTo(f * 20, 14); c.stroke();
  } else if (u.shape === 'hat') {
    c.fillStyle = '#3a1c5e';
    c.beginPath(); c.moveTo(0, -38); c.lineTo(12, -16); c.lineTo(-12, -16); c.closePath(); c.fill();
    c.fillRect(-16, -18, 32, 5);
    c.fillStyle = '#ffb03a';
    c.beginPath(); c.arc(f * 17, -8, 6, 0, 7); c.fill();
  } else if (u.shape === 'staff') {
    c.strokeStyle = '#8a5a2b'; c.lineWidth = 4;
    c.beginPath(); c.moveTo(f * 14, 20); c.lineTo(f * 14, -26); c.stroke();
    c.fillStyle = '#9be7ff';
    c.beginPath(); c.arc(f * 14, -30, 7, 0, 7); c.fill();
    c.fillStyle = '#ffffff';
    c.fillRect(-3, -2, 6, 16); c.fillRect(-8, 3, 16, 6);
  } else if (u.shape === 'daggers') {
    c.strokeStyle = '#e8eef5'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(-12, 4); c.lineTo(-24, -8); c.stroke();
    c.beginPath(); c.moveTo(12, 4); c.lineTo(24, -8); c.stroke();
    c.fillStyle = u.color;
    c.beginPath(); c.moveTo(-8, -20); c.lineTo(0, -30); c.lineTo(8, -20); c.closePath(); c.fill();
  } else if (u.shape === 'horns') {
    c.strokeStyle = '#e8dcc0'; c.lineWidth = 5;
    c.beginPath(); c.arc(-13, -20, 9, 0.4, 2.4); c.stroke();
    c.beginPath(); c.arc(13, -20, 9, 0.7, 2.7); c.stroke();
    c.fillStyle = '#5e2c1c'; c.fillRect(-17, -4, 34, 24);
  } else if (u.shape === 'wings') {
    c.fillStyle = 'rgba(255,190,220,0.85)';
    c.beginPath(); c.ellipse(-17, -8, 13, 6, -0.6, 0, 7); c.fill();
    c.beginPath(); c.ellipse(17, -8, 13, 6, 0.6, 0, 7); c.fill();
    c.strokeStyle = '#f5f5f5'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(0, 8); c.lineTo(0, 26); c.stroke();
  } else if (u.shape === 'orb') {
    c.fillStyle = '#c9a7ff';
    c.beginPath(); c.arc(f * 16, -16, 8, 0, 7); c.fill();
    c.strokeStyle = '#c9a7ff'; c.lineWidth = 2;
    c.beginPath(); c.arc(0, -12, 15, 0, 7); c.stroke();
  } else if (u.shape === 'tower') {
    c.fillStyle = '#aeb8c2';
    rr(c, -16, -24, 32, 44, 4); c.fill();
    c.fillStyle = '#6e7885';
    c.fillRect(-16, -24, 32, 8); c.fillRect(-4, -34, 8, 12);
  } else if (u.shape === 'crown') {
    c.fillStyle = '#ffd23f';
    c.beginPath();
    c.moveTo(-14, -20); c.lineTo(-14, -34); c.lineTo(-6, -24); c.lineTo(0, -38);
    c.lineTo(6, -24); c.lineTo(14, -34); c.lineTo(14, -20);
    c.closePath(); c.fill();
    c.fillStyle = '#8a1d1d'; c.fillRect(-19, -6, 38, 27);
  }
  c.restore();
}

export function drawUnitsWithHpAndIntent(c, state) {
  for (const u of state.units) {
    if (u.hp <= 0) continue;
    const { px, py } = tileCenter(u.x, u.y);
    const active = state.active === u;
    // team ring: blue heroes, red enemies; gold = acting now
    c.strokeStyle = active ? '#ffd23f' : (u.side === 'hero' ? '#57b6ff' : '#ff5545');
    c.lineWidth = active ? 5 : 3;
    c.beginPath(); c.ellipse(px, py + 22, 24, 9, 0, 0, 7); c.stroke();
    if (u.shield > 0) {
      c.strokeStyle = 'rgba(120,220,255,0.9)';
      c.lineWidth = 3;
      c.beginPath(); c.arc(px, py, 27, 0, 7); c.stroke();
    }
    drawSilhouette(c, u, px, py + 2);
    // name on a dark pill so adjacent units stay readable
    c.font = '800 12px system-ui, sans-serif';
    const nameW = c.measureText(u.name).width + 12;
    c.fillStyle = 'rgba(8,12,20,0.78)';
    rr(c, px - nameW / 2, py - 46, nameW, 17, 8); c.fill();
    text(c, u.name, px, py - 37, 12, '#ffffff', 'center', '800');
    // HP bar with numbers
    const w = 52, frac = Math.max(0, u.hp / u.maxHp);
    c.fillStyle = 'rgba(0,0,0,0.65)';
    c.fillRect(px - w / 2 - 1, py + 27, w + 2, 11);
    c.fillStyle = u.side === 'hero' ? '#4ade80' : '#f87171';
    c.fillRect(px - w / 2, py + 28, w * frac, 9);
    if (u.shield > 0) {
      c.fillStyle = '#7dd3fc';
      c.fillRect(px - w / 2, py + 28, Math.min(w, w * u.shield / u.maxHp), 4);
    }
    text(c, `${u.hp}${u.shield ? '+' + u.shield : ''}`, px, py + 33, 10, '#ffffff', 'center', '800');
    // status + intent badges
    const badges = [];
    if (u.burn) badges.push(['BURN ' + u.burn, '#f0653a']);
    if (u.rooted) badges.push(['ROOTED', '#a3e635']);
    if (u.curse) badges.push(['HEXED', '#c9a7ff']);
    if (u.overwatch) badges.push(['OVERWATCH', '#ffe45e']);
    if (u.evade) badges.push(['SMOKE', '#cbd5e1']);
    badges.forEach(([label, col], i) => {
      text(c, label, px, py - 50 - i * 12, 10, col, 'center', '800');
    });
    if (u.side === 'enemy' && u.intent && u.intent.target) {
      c.fillStyle = '#ff3c32';
      c.beginPath(); c.arc(px + 27, py - 16, 11, 0, 7); c.fill();
      text(c, '!', px + 27, py - 16, 15, '#ffffff', 'center', '900');
      text(c, `→${u.intent.target.name} ~${u.intent.expected}`, px, py + 48, 11, '#ffb3ab', 'center', '800');
    }
  }
  // floating combat text
  for (const f of state.floaters) {
    text(c, f.text, f.px, f.py, f.size || 20, f.color, 'center', '900');
  }
}

export function drawTurnOrderRail(c, state) {
  text(c, 'TURN ORDER', 24, 20, 13, '#ffd23f', 'left', '900');
  const order = state.order.filter(u => u.hp > 0);
  const startIdx = Math.max(0, order.indexOf(state.active));
  const shown = [...order.slice(startIdx), ...order.slice(0, startIdx)].slice(0, 11);
  shown.forEach((u, i) => {
    const x = 128 + i * 62, y = 8;
    c.fillStyle = i === 0 ? '#ffd23f' : (u.side === 'hero' ? '#1d4a6e' : '#6e1d1d');
    rr(c, x, y, 56, 44, 8); c.fill();
    c.strokeStyle = i === 0 ? '#ffffff' : 'rgba(255,255,255,0.35)';
    c.lineWidth = i === 0 ? 3 : 1;
    rr(c, x, y, 56, 44, 8); c.stroke();
    text(c, u.name.slice(0, 7), x + 28, y + 14, 11, i === 0 ? '#20160a' : '#ffffff', 'center', '800');
    text(c, `${u.hp} HP`, x + 28, y + 31, 10, i === 0 ? '#20160a' : '#cfe8ff', 'center', '700');
    if (i < shown.length - 1) text(c, '›', x + 59, y + 22, 16, '#8fa3b8', 'center', '900');
  });
  const map = MAPS[state.mapIndex];
  text(c, map.name, 1256, 18, 15, '#ffffff', 'right', '900');
  text(c, `Round ${state.round} · Enemies left ${state.units.filter(u => u.side === 'enemy' && u.hp > 0).length}`, 1256, 40, 13, '#ffd23f', 'right', '800');
  text(c, 'ASHFALL COMMAND', 24, 64, 17, '#ffffff', 'left', '900');
  text(c, map.goal, 250, 64, 13, '#cfe8ff', 'left', '600');
}

function button(c, state, id, x, y, w, h, label, sub, active, disabled) {
  c.fillStyle = disabled ? '#2a2f38' : active ? '#b7791f' : '#243447';
  rr(c, x, y, w, h, 9); c.fill();
  c.strokeStyle = active ? '#ffd23f' : 'rgba(255,255,255,0.35)';
  c.lineWidth = active ? 3 : 1;
  rr(c, x, y, w, h, 9); c.stroke();
  text(c, label, x + w / 2, y + (sub ? 15 : h / 2), 14, disabled ? '#7d8794' : '#ffffff', 'center', '800');
  if (sub) text(c, sub, x + w / 2, y + 33, 10.5, disabled ? '#7d8794' : '#cfe8ff', 'center', '600');
  state.buttons.push({ id, x, y, w, h, disabled });
}

export function drawHudForecastAbilitiesLog(c, state) {
  const x = 856, w = 400;
  c.fillStyle = 'rgba(13,20,32,0.96)';
  rr(c, x, 86, w, 612, 14); c.fill();
  c.strokeStyle = 'rgba(255,210,63,0.5)';
  c.lineWidth = 2;
  rr(c, x, 86, w, 612, 14); c.stroke();
  const u = state.active;
  let y = 112;
  if (u) {
    text(c, u.side === 'hero' ? 'YOUR TURN' : 'ENEMY TURN', x + 18, y, 13, u.side === 'hero' ? '#57b6ff' : '#ff5545', 'left', '900');
    text(c, `${u.name} · ${u.className}`, x + 18, y + 26, 24, '#ffffff', 'left', '900');
    text(c, `HP ${u.hp}/${u.maxHp}${u.shield ? ' +' + u.shield + ' shield' : ''} · Move ${state.moveLeft} · Range ${u.range} · Dmg ${u.dmg[0]}-${u.dmg[1]}`, x + 18, y + 52, 14, '#cfe8ff', 'left', '700');
    y += 74;
  }
  // forecast / targeting panel
  c.fillStyle = '#16233a';
  rr(c, x + 14, y, w - 28, 118, 10); c.fill();
  const f = state.forecast;
  if (f && state.forecastTarget) {
    const t = state.forecastTarget;
    text(c, `FORECAST → ${t.name} (${t.className}) HP ${t.hp}`, x + 28, y + 18, 15, '#ffd23f', 'left', '900');
    text(c, `${f.hit}% HIT`, x + 28, y + 50, 30, f.hit >= 70 ? '#4ade80' : f.hit >= 45 ? '#ffd23f' : '#f87171', 'left', '900');
    text(c, `Dmg ${f.lo}-${f.hi} · Crit ${f.crit}% · Exp ${f.expected}`, x + 170, y + 44, 15, '#ffffff', 'left', '800');
    text(c, f.lethal ? 'GUARANTEED KILL' : f.maybeLethal ? 'Possible kill' : `Leaves ~${Math.max(0, t.hp - f.expected)} HP`, x + 170, y + 66, 13, f.lethal ? '#4ade80' : '#cfe8ff', 'left', '800');
    text(c, f.parts.map(p => `${p.label} ${p.value > 0 ? '+' : ''}${p.value}`).join(' · '), x + 28, y + 92, 12, '#9fb8d8', 'left', '600');
    text(c, 'Click target to fire · right-click cancels', x + 28, y + 108, 11, '#7d95b5', 'left', '600');
  } else if (state.mode === 'ability' && state.selectedAbility) {
    const ab = ABILITIES[state.selectedAbility];
    text(c, ab.name.toUpperCase(), x + 28, y + 20, 17, '#ffd23f', 'left', '900');
    text(c, ab.desc, x + 28, y + 48, 13, '#ffffff', 'left', '600');
    text(c, 'Pick a highlighted target. Hover shows forecast.', x + 28, y + 76, 13, '#cfe8ff', 'left', '600');
  } else {
    text(c, 'HOW TO PLAY', x + 28, y + 18, 15, '#ffd23f', 'left', '900');
    const lines = [
      'Blue tiles = move (number = terrain cost)',
      'Red dashed outline = weapon range',
      'Hover an enemy = exact damage forecast',
      'Red ! + arrow = enemy intent next turn',
      'Pine -25% hit · Ridge +10% · Flank +15%',
    ];
    lines.forEach((s, i) => text(c, s, x + 28, y + 42 + i * 16, 12.5, '#dbeafe', 'left', '600'));
  }
  y += 130;
  // action buttons
  state.buttons = [];
  const heroTurn = u && u.side === 'hero' && !state.busy && state.screen === 'battle';
  const acted = state.acted;
  button(c, state, 'attack', x + 14, y, 118, 46, '⚔ Attack', `range ${u ? u.range : '-'}`, state.mode === 'attack', !heroTurn || acted);
  button(c, state, 'overwatch', x + 140, y, 118, 46, '◎ Overwatch', 'fire on move', false, !heroTurn || acted);
  button(c, state, 'endturn', x + 266, y, 120, 46, 'End Turn ⏎', 'Space', false, !heroTurn);
  y += 56;
  if (u && u.abilities) {
    u.abilities.forEach((id, i) => {
      const ab = ABILITIES[id];
      const cd = u.cooldowns[id] || 0;
      button(c, state, 'ability:' + id, x + 14 + i * 188, y, 180, 46,
        `${ab.icon} ${ab.name}${cd ? ' (' + cd + ')' : ''}`, ab.desc.slice(0, 30), state.selectedAbility === id, !heroTurn || acted || cd > 0);
    });
    y += 56;
  }
  // enemy intent list
  text(c, 'ENEMY INTENT (alpha-beta AI)', x + 18, y + 8, 13, '#ff8a7a', 'left', '900');
  y += 24;
  const intents = state.units.filter(en => en.side === 'enemy' && en.hp > 0 && en.intent).slice(0, 4);
  if (!intents.length) text(c, 'No enemies remain.', x + 18, y + 8, 12, '#cfe8ff');
  intents.forEach(en => {
    text(c, '⚠ ' + en.intent.text, x + 18, y + 8, 12.5, '#ffd9d4', 'left', '700');
    y += 19;
  });
  y += 8;
  // battle log: misses explain themselves here
  text(c, 'BATTLE LOG', x + 18, y + 8, 13, '#ffd23f', 'left', '900');
  y += 24;
  state.log.slice(-6).forEach(line => {
    const shown = line.length > 56 ? line.slice(0, 55) + '…' : line;
    text(c, shown, x + 18, y + 8, 11.5, '#b9cee8', 'left', '600');
    y += 17;
  });
  // terrain legend
  const ly = 656;
  text(c, 'Pine -25% hit · Ridge +10%/+2 dmg · Vent 4 burn', x + w / 2, ly, 11.5, '#8fa3b8', 'center', '600');
  text(c, 'River slow · Wall blocks sight · Keys 1/2 A O Space R', x + w / 2, ly + 19, 11.5, '#8fa3b8', 'center', '600');
}

export function drawScreenBanner(c, state) {
  if (state.screen === 'battle') return;
  c.fillStyle = 'rgba(8,12,20,0.82)';
  c.fillRect(0, 0, 1280, 720);
  const cx = 640;
  if (state.screen === 'title') {
    text(c, 'ASHFALL COMMAND', cx, 170, 64, '#ffd23f', 'center', '900');
    text(c, 'Turn-based tactics: out-position the Ash Host across 3 maps', cx, 222, 21, '#ffffff', 'center', '700');
    const feats = [
      '5 hero classes · 10 abilities · 5 enemy types · 6 terrains',
      'Exact damage forecast: cover, flank, high ground, crit',
      'Enemy intent telegraphed — alpha-beta AI shows its plan',
      'Push foes into ember vents, root chargers, shield the hunted',
    ];
    feats.forEach((s, i) => text(c, s, cx, 282 + i * 34, 18, '#cfe8ff', 'center', '600'));
    c.fillStyle = '#b7791f';
    rr(c, cx - 170, 450, 340, 64, 14); c.fill();
    text(c, '▶  START CAMPAIGN', cx, 482, 24, '#ffffff', 'center', '900');
    text(c, 'Mouse + keyboard · Space ends turn · every map ends in victory or defeat', cx, 552, 15, '#8fa3b8', 'center', '600');
    state.buttons = [{ id: 'start', x: cx - 170, y: 450, w: 340, h: 64 }];
  } else if (state.screen === 'victory' || state.screen === 'defeat' || state.screen === 'campaign') {
    const win = state.screen !== 'defeat';
    text(c, state.screen === 'campaign' ? 'CAMPAIGN WON!' : win ? 'VICTORY!' : 'DEFEAT', cx, 200, 68, win ? '#4ade80' : '#f87171', 'center', '900');
    text(c, MAPS[state.mapIndex].name + (win ? ' cleared' : ' — the Ash Host holds the field'), cx, 258, 22, '#ffffff', 'center', '700');
    const alive = state.units.filter(u => u.side === 'hero' && u.hp > 0).length;
    const stars = win ? (alive >= 5 ? '★★★' : alive >= 3 ? '★★☆' : '★☆☆') : '☆☆☆';
    text(c, stars, cx, 312, 44, '#ffd23f', 'center', '900');
    text(c, `Rounds ${state.round} · Enemies defeated ${state.kills} · Heroes standing ${alive}/5 · Score ${state.score}`, cx, 366, 19, '#cfe8ff', 'center', '700');
    const label = state.screen === 'campaign' ? '▶  PLAY AGAIN' : win ? `▶  NEXT: ${MAPS[state.mapIndex + 1].name.toUpperCase()}` : '↻  RETRY MAP';
    c.fillStyle = '#b7791f';
    rr(c, cx - 230, 420, 460, 64, 14); c.fill();
    text(c, label, cx, 452, 22, '#ffffff', 'center', '900');
    text(c, 'Campaign progress: ' + MAPS.map((m, i) => (i < state.mapIndex || (win && i === state.mapIndex) ? '✓ ' : '○ ') + m.name.split('·')[1].trim()).join('   '), cx, 530, 16, '#8fa3b8', 'center', '600');
    state.buttons = [{ id: 'next', x: cx - 230, y: 420, w: 460, h: 64 }];
  }
}

export function renderGame(c, state) {
  const g = c.createLinearGradient(0, 0, 0, 720);
  g.addColorStop(0, '#1a2436');
  g.addColorStop(1, '#0d1420');
  c.fillStyle = g;
  c.fillRect(0, 0, 1280, 720);
  drawTurnOrderRail(c, state);
  drawTerrainTiles(c, state);
  drawRangeOverlays(c, state);
  drawEnemyIntentArrows(c, state);
  drawUnitsWithHpAndIntent(c, state);
  drawHudForecastAbilitiesLog(c, state);
  drawScreenBanner(c, state);
}

export { forecastAttack };
