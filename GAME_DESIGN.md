# Game Design — Domain Breaker

## Pillars
1. **Fast, readable retro FPS feel** — DOOM-era movement speed, chunky pixel art, punchy feedback (hit-stop, shake, flashes, damage numbers, hit markers, hurt arrows).
2. **Sorcery as a fighting game** — every fighter is a full kit; guards, parries, dodges, i-frames and timing-based Rift Flashes reward skill.
3. **Domains are the climax** — an expensive, interruptible, high-stakes move that can be countered (clash, Hollow Veil, breaking the barrier from outside, interrupting the cast) and that is punished by burnout.

## Core loop
Explore a district → fight curses → find keys/secrets/relics → defeat guardians/rogues → reach the seal gate → earn XP, mastery and unlocks → try harder difficulties, other modes and other fighters.

## Combat systems (implemented, see `src/world.js`, `src/abilities.js`, `src/main.js`)
| System | Rules |
|---|---|
| Health / poise | HP; poise regenerates 25%/s; heavy damage breaks poise → stagger stun. |
| Cursed energy (CE) | Pays for techniques and domains; regenerates per fighter; Focus (hold R) ×4.5 regen but slow movement; guarding ×0.35 regen; burnout ×0.3. Fighters with 0 CE (Taji, Mika) build **adrenaline** from dealing/taking damage instead. |
| Energy reinforcement | Guarding with CE converts part of incoming damage into an energy cost. |
| Guard / parry | Hold G: frontal block (per-kit reduction). Guard pressed within the parry window before a melee hit = perfect parry (attacker staggered, kit-specific onParry). Variants: Infinity (stops everything, drains 18 CE/s), barriers, reflect guards, knockback-immune guards. |
| Dash / dodge | Shift: 2–3 charges, recharge 1.3s each. Space: dodge roll with 0.32s i-frames, 0.8s cooldown. Hazards don't hurt mid-dash/dodge. |
| Combos & finishers | Consecutive primary hits build a combo (1.4s window); every 4th hit is a finisher (×1.6). |
| Rift Flash | After a melee hit a ring closes on the crosshair; a **fresh click** within ±70ms (per-kit) of the beat = 2.5× unblockable crit, big knockback/stagger, +15 CE, "zone" buff. Clicking early breaks the rhythm; holding the button never triggers it. |
| Crits | Base per fighter; backstabs; Rift Flash; passives. |
| Knockback / wall slam | Knockback velocity; hitting a wall faster than 6.5 tiles/s deals slam damage (environmental). |
| Statuses | burn, bleed, poison, chill (4 stacks → freeze), freeze, shock (3 stacks → stun), stun, root, slow, silence, weaken, vulnerable, mark, regen, haste, confuse, soak, mutated, framed, caged, shield, nail, charge, sealed, soulbound. |
| Summons / transforms | Lifetimes, owner-following AI, max counts; transformations are timed buffs (ultimates). |
| Environment | Explosive barrels, destructible crates (drops), lava/toxic/live-rail/thorn floors, water slow, secret push walls, locked doors. |

## Domain engine (`src/domains.js`)
- **Cast:** 0.9s hand-sign (bosses 1.2s); stuns/freezes interrupt it ("DOMAIN FAILED", 8s cooldown).
- **Closed domain:** barrier radius `r`; actors inside at expansion are trapped, outsiders are kept out; techniques become **sure-hit** (ignore dodge/guard) through `Dhit`/`Dstat`. Projectiles from outside damage the barrier (`barrierHp = 140 + 2×strength`) and can shatter it.
- **Open domain:** no barrier, larger area, no trapping.
- **Transform / ultimate:** immediate timed transformation.
- **Clash:** expanding inside an enemy domain starts a clash. Power = strength, current/max energy, environment affinity, open-vs-closed, low-HP desperation, random, timing; meter drifts toward the stronger side, players mash F, AI presses at skill-based rate. Loser's domain shatters (6s burnout, half energy); winner's domain starts fresh.
- **Hollow Veil:** pressing F inside an enemy domain without a domain ready costs 20 CE for 5s of 92% sure-hit reduction.
- **Burnout:** after a domain ends naturally the caster's techniques are sealed for 4s.

## Modes (`src/modes.js`)
- **Campaign** — 10 chapters across subway, tunnels, city, rooftops, hospital, academy, temple, forest, volcano and arena themes; procedurally laid out from fixed seeds (identical every play); red-key locks validated by BFS; 2–3 secrets each; bosses in chapters 2, 5, 7, 9, 10; rogue sorcerer elites in 4, 6, 8. Story text and tips per chapter.
- **Endless Survival** — waves of `4 + 1.6n` enemies scaling HP by 7%/wave; a boss every 5 waves; rogue sorcerers from wave 7; pickups and an upgrade pick (3 of 10) after each wave; top-10 scores.
- **Boss Rush** — any boss alone or the 5-boss Gauntlet (50% heal between bosses, time-based score).
- **Training** — unlimited energy, no cooldowns, invulnerability, curse/boss/sparring spawns, enemy domain test for clashes, refill.
- **Sorcerer Duel** — best of 3 vs an AI sorcerer (easy/normal/hard/master), domains sealed for the first 7s of each round; beating a duel-unlock fighter unlocks them.

## Enemies & AI (`src/enemies.js`, `src/ai.js`)
Curses: Lurker (melee), Spitter (ranged), Skitter (fast), Shellback (frontal shell, slow turning — flank it), Broodmother (summoner), Brute (heavy charge/slam), Hexer (homing silence orbs, blinks away). Summons: hounds, nue, polyps (kamikaze), Rika, spirits, worms, leviathan, drones, minions. Bosses: Railmaw, The Matron, Thousand-Eye Abbot (domain), Ash Colossus (domain), Hollow Sovereign (sorcerer-like, domain) — each with weighted move scripts, telegraphs and HP-threshold phases. AI uses a BFS flow field for pathing, line-of-sight steering, zig-zag approaches, projectile dodging, retreating, and (sorcerers) guard/parry reactions, focus, technique heuristics and domain expand/clash/veil decisions.

## Difficulty
Easy / Normal / Hard (unlock: clear chapter 5) / Nightmare (unlock: clear the campaign): scales damage in/out, enemy HP, AI skill and score multiplier.

## Progression (`src/progression.js`)
Account XP (400/level), per-fighter mastery 0–5 (palette cosmetics at 2/3/5), unlocks by campaign chapter, duel wins, account level or survival wave; 27 achievements; stats; high scores; export/import save codes.

## Performance budget
Internal resolution 320–800 px wide (16:9), scaled with nearest-neighbour. Object pooling for particles, spatial hash for actors, cached textures/sprites, frame cap, presets. Measured JS cost in headless Chromium on the build machine: ~1.2 ms (low) / 2.0 ms (medium) / 3.6 ms (high) render + ~0.3 ms simulation + ~0.3 ms HUD per frame. Real Chromebook performance has **not** been measured (see TESTING.md).
