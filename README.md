# makefun-ashfall-command

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Noct00-bit/makefun-ashfall-command/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Noct00-bit/makefun-ashfall-command/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**Ashfall Command** — turn-based tactics against the Ash Host. Every enemy
shows its intent before it acts; every shot shows its exact forecast before
you commit. Positioning is the weapon.

- **3 campaign maps**: Ember Ford (river crossing), Ruined Causeway
  (sight-line walls, vent pushes), Throne of Cinders (the Ash Tyrant boss,
  who summons stingers and slams clustered heroes). Each map ends in
  victory or defeat, with stars and score.
- **5 hero classes**, distinct silhouettes: Vanguard (shield, pushes),
  Ranger (hood + bow), Pyromancer (pointy hat, area fire), Warden
  (staff, heals/shields), Skirmisher (twin daggers, flank crits).
- **10 abilities**: Shield Bash, Bulwark Guard, Piercing Shot, Pinning
  Shot, Ember Nova, Ignite, Mend, Aegis Shield, Dash Strike, Smoke Veil —
  plus basic attacks and overwatch for everyone.
- **5 enemy types**: Ash Brute, Cinder Stinger, Hexer (curses your aim),
  Bulwark, and the Ash Tyrant boss.
- **6 terrains that change the plan**: meadow, pine cover (-25% to be
  hit), high ridge (+10% hit, +2 dmg), river (slow, no cover), ruin wall
  (blocks move and sight), ember vent (4 burn — shove enemies in).
- **Exact damage forecast**: hit %, damage range, crit, expected damage,
  kill chance, and every modifier named (cover / flank / high ground /
  hex / smoke / long shot). Misses explain themselves in the battle log:
  "rolled 81 vs 60% (Pine cover -25%)".
- **Telegraphed enemy intent**: a 2-ply alpha-beta search picks each
  enemy's move + target; the plan is drawn as a red arrow and listed in
  the HUD, so you can root, shield, or reposition against it.
- **Turn order rail** by speed, individual unit turns, Dijkstra movement
  ranges with terrain costs, Bresenham line-of-sight, flanking pincers,
  burn/root/hex/shield/overwatch statuses, synthesized sound, no assets.

Play: serve `game/` statically and open `index.html`. Click blue tiles to
move, hover an enemy for the forecast, click to attack. Keys: 1/2
abilities, A attack, O overwatch, Space end turn, R restart map,
right-click cancels targeting.

Built for the make.fun "best turn-based tactics game" bounty. MIT licensed.
