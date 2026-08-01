# Design QA — Compact single-screen layout

- Source visual truth: `/var/folders/q1/wq49k9593jj4c48bkw7w5k9r0000gn/T/codex-clipboard-86d06c03-375f-4c79-bfe2-88403e14da66.png`
- Browser-rendered implementation: `/Users/stevenfuncke/Documents/taptaptype/type-theatre/qa-artifacts/compact-mech-active-1280x800-final.png`
- Responsive evidence: `/Users/stevenfuncke/Documents/taptaptype/type-theatre/qa-artifacts/compact-1180x720.png`
- Combined comparison: `/Users/stevenfuncke/Documents/taptaptype/type-theatre/qa-artifacts/design-comparison-1280x800-final.png`
- Viewport: 1280×800 CSS px and 1180×720 CSS px
- Source pixels: 1914×1274. The source includes an annotation header outside the console frame.
- Implementation pixels: 1280×800 at device scale factor 1.
- Density normalization: for the full-view comparison, both images were proportionally scaled to 766 px high beneath a 28 px label band. The source became 1147×766 and the implementation became 1226×766; no stretching was used.
- State: Mech Arena, Act 1, Shield Bash loaded with the prompt `dad`, first character active.

## Full-view comparison evidence

The final implementation matches the approved hierarchy and density: narrow fixed rails frame one continuous play column; HP capsules overlay the scene; the prompt is a solid lower band; moves form one compact row immediately above a full five-row keyboard. The live sticker art intentionally occupies the sprite reservations shown as dashed placeholders in the source.

At both tested viewports, document dimensions equal viewport dimensions, so there are no scrollbars. The keyboard bottom remains inside the console frame, and HP capsule bounds do not intersect actor bounds.

## Focused region comparison evidence

- Keyboard: all five rows share the same measured left and right edges. At 1280×800 every row measured 1092 px wide and the minimum key height was 46.19 px. At 1180×720 every row measured 1034 px wide and the minimum key height was 47.19 px.
- Prompt and moves: typed/current/waiting prompt states are visually distinct, the current character is underlined, keys remaining updates, and the selected move remains fully opaque while the other moves are unavailable during typing.
- Rails and scene: run statistics stay visually subordinate; act chips retain a fixed footprint; opening the menu uses an overlay and does not move the board.

## Required fidelity surfaces

- Fonts and typography: existing Inter/system and monospace stacks are preserved. Hierarchy, weights, small-caps labels, prompt sizing, truncation, and line heights match the source intent without introducing a font dependency.
- Spacing and layout rhythm: the console frame, fixed rails, stage/prompt proportions, 50 px move row, aligned keyboard rows, borders, radii, and compact padding match the approved composition.
- Colors and visual tokens: only the existing app tokens and previously used board colors are used. State colors retain their existing meanings for focus, danger, progress, and active keys.
- Image quality and asset fidelity: existing high-resolution player and opponent sticker assets are used with contain scaling and no placeholder or generated replacement art.
- Copy and content: existing content data remains authoritative for encounter, actor, theme, and move names. The removed tip, briefing, and battle-log copy no longer competes with the play loop.

## Comparison history

### Pass 1

- [P2] The keyboard consumed slightly more vertical space than the reference, reducing the scene's breathing room.
- [P2] The selected move inherited disabled opacity while a prompt was active, weakening the selected state.

Fixes made:

- Reduced the default keyboard track from 292 px to 278 px and the move track from 54 px to 50 px, returning 18 px to the play window while preserving key heights above 40 px.
- Added an explicit selected-disabled state with full opacity.

### Pass 2

Post-fix evidence in `compact-mech-active-1280x800-final.png` shows a 304 px stage scene, 46.19 px minimum key height, fully opaque selected move, aligned row edges, and no page overflow. No actionable P0/P1/P2 differences remain.

## Primary interactions tested

- Opened the administrative menu and changed from Ballet Theater to Mech Arena.
- Loaded Shield Bash and confirmed the typing arena received focus.
- Entered an incorrect key, confirmed the mistake counter changed and the prompt remained recoverable, then completed the prompt successfully.
- Checked the active-key highlight count (one), selected-move count, responsive geometry, sprite loading, and persistent rail placement.
- Checked browser console warnings and errors: none.

## Findings

No actionable P0/P1/P2 findings remain.

## Follow-up polish

- [P3] The source uses placeholder sprite boxes while the implementation shows final sticker art; this is an expected asset improvement rather than design drift.
- [P3] Existing content names are slightly longer than the abbreviated labels in the layout drawing; content data remains authoritative per the brief.

final result: passed
