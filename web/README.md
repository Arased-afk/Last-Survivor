# LAST SURVIVOR — Browser build

This is the first browser-playable direction for the project, separate from the earlier Godot experiment.

## Run
Serve the repository's `web/` directory from any static web host. The page loads Three.js as an ES module and a rigged, textured soldier model from the model provider.

## Controls
- WASD — move
- Mouse — rotate camera (click the scene to lock pointer)
- Left mouse — fire
- Right mouse — aim
- Shift — sprint
- R — reload
- E — collect nearby supply
- Touch devices — on-screen movement and action controls

## Current prototype scope
- Procedural island terrain, roads, small settlements, trees and rocks
- Third-person camera and animated soldier model
- Bot opponents, shooting, health, ammo and pickups
- Closing safe zone, minimap and match end state

This is an early playable slice, not a finished PUBG-scale game. The soldier model is provided under the MIT license; retain its license notice when distributing the model. The game uses original code and does not include PUBG's proprietary maps, models, branding or audio.
