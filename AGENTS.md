# Type Theatre Agent Notes

Type Theatre is a greenfield Vite + TypeScript + React typing-game prototype.
The first playable draft lives in `type-theatre/`.

## Product Priorities

- Prove the typing encounter loop before adding world navigation, audio, or richer art.
- Keep the typing engine theme-agnostic. Mech attacks, ballet moves, and future themes should react to engine events instead of changing engine code.
- Keep curriculum, encounters, prompts, and action definitions in editable data files.
- Favor keyboard-first desktop play. Mobile may load, but on-screen touch typing is not a core path.
- Avoid difficulty death spirals. Mistakes can reduce score, focus, or damage, but a child should always be able to recover.

## Current MVP Cut

- One playable theme: Mech Arena.
- Three encounters.
- Three action types mapped to prompt difficulty.
- Linear encounter selection.
- Local save only.
- No Phaser, backend, account system, audio, PWA, or share-code saves yet.

## Development Commands

Run commands from `type-theatre/`.

```powershell
npm.cmd install
npm.cmd run dev
npm.cmd run build
npm.cmd run lint
```

Use `npm.cmd` on Windows because PowerShell may block `npm.ps1`.

## Architecture Rules

- `src/game/typingEngine.ts` should not contain theme-specific terms.
- `src/game/saveGame.ts` owns save schema versioning and checksum handling.
- `public/content/type-theatre-demo.json` owns demo content.
- Progress unlocks are based on `highestCompletedEncounterIndex`; do not use per-run encounter state to decide route unlocks.
- Retrying an act should reset only the encounter run, not the progress unlock track.
- If save data changes, bump schema handling deliberately and keep migration/failure behavior explicit.
- If adding a second theme, prefer new data, copy, art, and animation mappings before touching engine logic.

## QA Expectations

- Run `npm.cmd run build` before handoff.
- Preview with Playwright or a local browser and check both desktop and narrow viewport behavior.
- Confirm the typing panel receives keyboard focus after selecting an action.
- Confirm local save can complete encounters and reset cleanly.
