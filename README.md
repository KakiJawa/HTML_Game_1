# AURELIA: Gilded Vespers

A 3D turn-based parry duel built in the browser with **Three.js** and procedural **Web Audio**. Face three fallen monarchs inside a ruined cathedral—read each sigil, parry, dodge, or leap on the chime, shatter their floating relics, and fight alongside your spirit companion **Lyra**.

## Features

- **Active Turn-Based Combat**: Offensive timing QTEs (`STRIKE!`) on your attacks, plus an **8-skill loadout deck** (equip 3 active skills alongside the `VESPERA FINALE` ultimate).
- **Mixed Defensive Prompts**: Distinct **Parry** (gold), **Dodge** (cyan), and **Jump** (emerald) cues with feints, delayed slams, and clickable Defense Pad buttons for mouse/touch.
- **3 Multi-Phase Bosses**: **Vaelor** (The Sunken Prelate), **Seraiah** (Eclipse Seraph), and **Malakor** (Sovereign of Ash)—each with Phase I & Phase II movesets, unique gimmicks (healing channels, Eclipse Feathers, Void Curse sigils), and mid-fight dialogue.
- **Spirit Companion & Interactive Arena**: Charge **Lyra** to trigger a free **Duo Burst** (`E`), and click floating 3D feathers, void sigils, and Golden Hymn Crystals directly in the arena.
- **Relics, Ranks & Replayability**: Draft 1 of 3 **Relics** (12 total) after each trial, chase **D → S+** fight ranks saved in `localStorage`, and play across **Pilgrim**, **Duelist**, **Torment**, and **Endless Echoes**.
- **Procedural Visuals & Audio**: Custom GLSL post-processing (impact frames, bloom, chromatic split), pooled VFX particles, slow-motion overkill finishers, and synthesized cathedral organ/choir/SFX.

## Controls

| Action | Keys / Input |
| --- | --- |
| Use equipped skill | `1`–`4` or click command deck |
| Parry / Offensive Strike QTE | `SPACE` / `ENTER` (or click canvas) |
| Dodge | `SHIFT`, `A`, `D`, `←`, `→` (or click Defense Pad) |
| Jump | `W`, `↑`, `J` (or click Defense Pad) |
| Lyra Duo Burst (at 100% Sync) | `E` or click `DUO [E]` |
| Shatter 3D arena sigils | Click directly on floating crystals/feathers |
| Skip boss intro | `SPACE` / `ENTER` / `ESC` / click |
| Toggle mute | `M` |
| Close Deck / Settings modal | `ESC` |

## Run Locally

Requires **Node.js** (or any static HTTP server, since the game uses ES modules).

```bash
node serve.mjs
```

Then open [http://127.0.0.1:4173](http://127.0.0.1:4173) in a modern WebGL-capable browser.
*(Note: Three.js `0.187.0` and Google Fonts are loaded via CDN.)*

## Project Structure

- `index.html` / `styles.css` — Layout, HUD, QTE overlays, modals, and gothic UI styling
- `serve.mjs` — Minimal local HTTP static server
- `src/main.js` — Game loop, turn flow, input routing, raycasting, relics, and persistence
- `src/content.js` — Difficulties, 8 skills, 12 relics, expanded Phase I/II boss moves, dialogue, and rank scoring
- `src/actions.js` — Action choreography, camera cuts, VFX bursts, and overkill finishers
- `src/qte.js` — Defensive Parry/Dodge/Jump rings (with feints & delays) and offensive Strike QTEs
- `src/characters.js` / `src/companion.js` — Aurelia, the 3 bosses, and Lyra 3D rigs
- `src/arenaEvents.js` — Raycastable floating 3D sigils, feathers, and Golden Hymn Crystals
- `src/environment.js` / `src/shaders.js` / `src/textures.js` / `src/vfx.js` / `src/camera.js` — Cathedral arena, shaders, pooled particles, and camera rig
- `src/audio.js` — Procedural Web Audio synthesizer with cathedral reverb bus
- `src/state.js` / `src/constants.js` — State schema, event bus, and base constants
