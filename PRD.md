# Type Theatre PRD

**Date:** June 17, 2026  
**Status:** Draft 1 implementation target  
**Audience:** Kids ages 6 and 7 who have started home-row typing  
**Platform:** Web, keyboard-first, hosted on Cloudflare Pages later

## Summary

Type Theatre is an educational typing game with selectable theatrical themes. The first demo proves a Pokemon-like encounter loop using Mech Arena. A future Ballet Theater skin should use the same typing engine and curriculum while changing verbs, visuals, rewards, and feedback.

## Goals

- Make typing practice feel like a short, satisfying game loop.
- Build confidence with home-row keys before adding pressure.
- Keep content editable by a non-engineer Director.
- Keep the app deployable as a free static site.
- Build a foundation where new themes can be added without rewriting the engine.

## Non-Goals For Draft 1

- No Phaser or game-engine dependency.
- No free-roam overworld.
- No backend, accounts, leaderboards, or cloud sync.
- No URL save codes yet.
- No music, sound effects, or generated art yet.
- No punctuation, capitalization, long-word curriculum, or timed speed drills yet.

## Technical Direction

- Vite + TypeScript + React.
- Pure React/DOM for draft 1.
- Data-driven encounters from JSON.
- Local save through `localStorage`.
- Versioned save envelope with checksum.
- Cloudflare Pages-compatible static build.

## Core Loop

1. Player selects an available encounter.
2. Player chooses one of three actions.
3. The chosen action presents a typing prompt.
4. Correct keys advance the prompt.
5. Incorrect keys are rejected, counted, and gently penalize focus.
6. Completing the prompt resolves the action.
7. Damage/reward is based on action power, accuracy, and focus.
8. Encounter completes when the opponent meter reaches zero.

## Draft 1 Content

Playable theme: Mech Arena.

Encounters:

1. Garage Wake-Up: home-row key combinations.
2. Split-Hand Drill: left/right hand separation and simple patterns.
3. First Field Test: short early-reader words from learned keys.

Actions:

- Machine Gun: easiest letter bursts, low damage, quick wins.
- Shield Bash: short patterns, steady damage.
- Missile Launcher: short learned words, higher damage, still untimed.

## Difficulty Principles

- Earliest encounters have no countdown timer.
- Wrong keys must be corrected by trying the expected key.
- Mistakes reduce focus and final effectiveness, but never lock the player into failure.
- Focus has a floor so a struggling kid can still finish.
- Timers, stricter penalties, and speed scoring are post-MVP.

## Save Requirements

Draft 1 local save stores:

- Schema version.
- Checksum.
- Selected theme.
- Highest completed encounter index for progress unlocks.
- Best per-encounter stats.
- Updated timestamp.

If a save is corrupt or incompatible, the app should fail gracefully by starting fresh.

Retries are separate from progress unlocks. A player can replay any unlocked or cleared act without reducing the highest completed lesson.

## Future Roadmap

1. Add Ballet Theater as a second full theme.
2. Add shareable URL-hash save codes using the same versioned save envelope.
3. Add a simple node map.
4. Add speech support for letters and words.
5. Add music and sound effects.
6. Add PWA install/offline support.
7. Add punctuation, capitalization, and gentle timed modes.
8. Add richer sprites, animation, and theme-specific reward screens.

## Asset Backlog

See the final handoff notes for a fuller production asset list. At a high level, Type Theatre will need sprites, backgrounds, UI frames, action animations, music loops, sound effects, word lists, theme copy, and accessibility/readability polish.
