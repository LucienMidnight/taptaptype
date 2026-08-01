# Type Theatre

A keyboard-first educational typing game for kids. The current pure React/DOM prototype includes an eight-level Mech Arena curriculum, a three-level Ballet Theater route, local save, and a theme-agnostic typing engine.

## Run Locally

Use `npm.cmd` on Windows if PowerShell blocks `npm.ps1`.

```powershell
npm.cmd install
npm.cmd run dev
npm.cmd run build
```

## Important Files

- `../PRD.md`: product plan and scope.
- `../AGENTS.md`: working notes for future AI agents.
- `public/content/type-theatre-demo.json`: editable demo encounters and prompts.
- `src/game/typingEngine.ts`: theme-agnostic typing logic.
- `src/game/saveGame.ts`: versioned local save handling.
- `src/App.tsx`: current playable shell and encounter UI.

Progress unlocks are separate from retries: completing an encounter advances the highest unlocked lesson, while Retry Act restarts only the selected encounter.

## Prototype Scope

- No Phaser.
- No backend.
- Gentle timer and confidence goals begin in later Mech levels.
- No share-code saves yet.
- No final art or audio yet.

The aim is to make the typing loop playable enough to refine with real kid feedback.
