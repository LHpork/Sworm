# Sworm

A VR horror game. You are a proboscis monkey with no legs, a rusty pistol and a machete, and the forest is full of worms.
Move with your arms, fight off the swarm, rip worms open with your hands, and spend the worm money on better weapons.
It runs in a headset's browser through WebXR (the web version of OpenXR), so there is nothing to install.

Cartoon horror with a lot of blood. Settings > Gore turns it down.

## Play

```bash
npm install
```

```bash
npm start
```

Open http://localhost:8080. On a normal screen you get a preview with fake arms.

**On a headset**, browsers allow VR only on `https` pages or `localhost`:

- **GitHub Pages**: in the repository, Settings > Pages > Deploy from a branch > `main`, `/ (root)`. Solo play. Every push to
  `main` updates the game a minute or two later; reload the page in the headset to get it.
- **Other static hosting** (itch.io, Netlify): upload `index.html`, `sw.js`, `src`, `assets` and `vendor`. Solo play.
- **Node hosting** (any host that runs `npm start` with https): the same, plus other players. Add `?room=name` for a private room.
- **Quest on a USB cable**: `adb reverse tcp:8080 tcp:8080`, then open `http://localhost:8080` in the headset.

## Controls

| | Headset | Screen preview |
|---|---|---|
| Run | Push the ground backwards, one arm after the other | WASD |
| Jump | Push down hard with both hands | Space |
| Climb | Hold grip near a surface, pull | Hold right mouse, or Q / E |
| Draw a weapon | Reach to it on your body, hold grip. Let go to put it back | 1 to 5 or wheel, 0 for empty hands |
| Attack | Trigger fires; swing the machete; throw bombs | Left mouse |
| Reload | A, or put the gun back | R |
| Grab a worm | Grip on it | Hold right mouse |
| Rip it open | Grip it with both hands and pull apart | Then hold left mouse too |
| Turn | Right stick (snap or smooth) | Mouse |
| Menu, shop | B, Y or X | M |

## How a game goes

- Worms come in **phases**, each bigger and faster than the last, with 20 seconds of quiet between them.
- Worms only **slither**. They never jump and never hang on to you: they come up to you, lift the front half and bite, then turn
  away and come again. Step back and the bite falls short. Diggers go under and crawl out beside you.
- New kinds join as you go: grubs and crawlers, then spitters (3), burrowers (4) and brutes (6).
- Every fifth phase is a **boss**: The Writher, Brood Mother, Old Rot. Then they come round again, tougher. It ploughs along the ground at you, then
  rears up out of its hole. Shoot or rip off the glowing sacs.
- Every kill pays. **Ripping pays double.** Big worms have to be hurt first.
- Weapons and body upgrades have five levels. You start with the machete and pistol; bombs, shotgun and flamethrower are bought.
- Dying keeps your money and upgrades. Beating a boss lets you start from the phase after it.

## Code

| File | Job |
|---|---|
| `src/phases.js` | Every worm, boss and phase. **Tune the difficulty here** |
| `src/arsenal.js` | Weapons, upgrades and prices |
| `src/swarm.js` | How worms move, attack, get held and torn. No graphics, so it can be tested alone |
| `src/wormview.js` | Draws every worm as one smooth ringed tube |
| `src/gore.js`, `puffs.js` | Blood, stains, chunks; smoke, fireballs and blood in the air |
| `tools/vfx/` | The scripts that made the pictures for skin, blood and fire. The game does not need them to run |
| `src/armoury.js` | Weapon models, holsters, shooting |
| `src/game.js` | Ties a fight together: money, health, lights, wrist panel, messages |
| `src/locomotion.js` | Arm movement. All the feel is in `TUNING` at the top |
| `src/colliders.js`, `terrain.js` | Collision world, ground, edge of the map |
| `src/layout.js`, `forest.js`, `textures.js` | What is in the forest, and drawing it |
| `src/avatar.js`, `wardrobe.js`, `shapes.js` | The monkey, hats, faces and hands |
| `src/cosmetics.js`, `shop.js` | Outfits; the player's money, levels and purchases |
| `src/input.js` | Headset input, and the fake arms for screens |
| `src/menu.js`, `settings.js` | Menus and saved settings |
| `src/owner.js` | The name in the copyright notice |
| `src/audio.js` | All sound and music, made in code |
| `src/net.js`, `server.mjs` | Other players and rooms |

## Tests

`npm test` runs movement, shop and worm tests without a browser. `test:vr`, `test:combat`, `test:shop`, `test:screen`,
`test:net` and `test:hosted` (each with `npm run`) play the real page in an emulated Quest 3, on a screen, with two players,
and as a plain website. These need
Playwright and Chromium.

## Who owns it

© 2026 the creator of Sworm. All rights reserved. You are welcome to play it and read the code, not to copy or re-upload it: see
`LICENSE`. three.js and the Lilita One font keep their own licences. Blood stains and flesh start from free (CC0) pictures by Dino0040,
ExileGL and cron on OpenGameArt.

## Not done yet

- **Not tried on a real headset.** Comfort, arm feel, frame rate, how hard it is and how it sounds need a person in a Quest.
- **Playing together is only half there.** You see other players' monkeys and outfits, but worms, blood, money and held
  weapons are separate for each player. No voice chat.
- Weapons need controllers; hand tracking is not supported.
- Worm money is only earned in the game. Saves live in the player's own browser: they do not follow someone to another
  device, and a determined player could edit them.
