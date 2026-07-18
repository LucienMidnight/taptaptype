# Type Theatre

Draft 1 of a keyboard-first educational typing game for kids. The current demo is a pure React/DOM prototype with one playable Mech Arena theme, three data-driven encounters, local save, and a theme-agnostic typing engine.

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

## Draft 1 Scope

- No Phaser.
- No backend.
- No timer pressure.
- No share-code saves yet.
- No final art or audio yet.

The aim is to make the typing loop playable enough to refine with real kid feedback.
