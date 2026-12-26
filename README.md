# Sworm

A VR horror game. You are a proboscis monkey with no legs, an old pistol and a machete, and the forest is full of worms.
Move with your arms, fight off the swarm, rip worms open with your hands, and save up worm money for 22 weapons and gadgets.
It runs in a headset's browser through WebXR (the web version of OpenXR), so there is nothing to install.

Cartoon horror with a lot of blood. Settings > Blood and guts turns it down.

## Play

```bash
npm install
```

```bash
npm start
```

Open http://localhost:8080. On a normal screen you get a preview with fake arms.

**On a headset**, browsers allow VR only on `https` pages or `localhost`:

- **GitHub Pages**: in the repository, Settings > Pages > Deploy from a branch > `main`, `/ (root)`. Every push to
  `main` updates the game a minute or two later; reload the page in the headset to get it.
- **Other static hosting** (itch.io, Netlify): upload `index.html`, `privacy.html`, `app.webmanifest`, `sw.js`, `src`, `assets` and `vendor`.
- **Quest on a USB cable**: `adb reverse tcp:8080 tcp:8080`, then open `http://localhost:8080` in the headset.

## Controls

| | Headset | Screen preview |
|---|---|---|
| Run | Push the ground backwards, one arm after the other | WASD |
| Jump | Push down hard with both hands | Space |
| Climb | Hold grip near a surface, pull | Hold right mouse, or Q / E |
| Draw a weapon | Reach to it on your body, hold grip. Let go to put it back | 1, 2 guns; 3, 4 melees; 5, 6 gadgets; or the wheel. 0 for empty hands |
| Attack | Trigger fires; swing a melee | Left mouse |
| Use a gadget | Let go of it to throw it or put it down. Put it back on your chest to keep it. Eat the banana at your mouth | Left mouse |
| Steady a long gun | Grip the front of it with your other hand | By itself |
| Grappling hook | Aim at a tree, hold the trigger | Hold left mouse |
| Reload | A, or put the gun back | R |
| Grab a worm | Grip on it | Hold right mouse |
| Rip it open | Grip it with both hands and pull apart | Then hold left mouse too |
| Turn | Right stick (snap or smooth) | Mouse |
| Look straight ahead again | Hold the Meta button | |
| Menu, shop | B, Y or X | M |
| Microphone on or off | Hold the right stick in for half a second | V |

Everybody runs equally fast. That is why Settings has no speed: the numbers are in `TUNING` in `src/locomotion.js`.

## Playing online

PLAY ONLINE in the main menu. Up to **20 players** share one lobby and fight the same worms. No server of our own, no accounts, no text chat, no typed names.

- **Join any lobby** finds the fullest open one of your mode (easy, medium, hard) with room, or starts one. **New private lobby** gives a four-letter code; friends type it under **Enter a friend's code**.
- More players bring more worms and tougher bosses. The killer gets full pay, helpers half, and a boss pays everybody.
- If you go down you are back after eight seconds, with half your health. If everybody is down at once, the lobby goes back to the last boss it beat.
- The menu does not stop the fight, but worms leave you alone while you are in it. The next phase starts early if everyone votes for it.
- **You can talk.** Voices come from where the monkeys are, and get quieter with distance; in a private lobby friends hear each other everywhere. The first time you go online the game asks whether you want to talk or just listen. **VOICES** in the menu has the microphone, the volume of the others, and a list where you mute anybody. Somebody you mute cannot hear you either.

How it works: one player's browser is the host and moves the worms. The others connect straight to it (WebRTC). If the host leaves, the next player takes over in the same phase.
Every voice goes straight from one player to the other, in an encrypted call of its own, and is never recorded. Up to 8 players everybody is connected to everybody, in bigger lobbies to those around them, and never to more than 12. While both microphones are off there is no call at all.
A headset cannot show the browser's question about the microphone in VR. So the game leaves VR for a moment, and goes back in to where you were.
Players find each other through the free public [PeerJS](https://peerjs.com/) service, so if that is down, or a network blocks it (some schools and hotels), online play does not work and solo still does.
Because players connect directly, everybody in a lobby can see the internet address of the others, as in any direct connection.
To use your own meeting service, run [PeerServer](https://github.com/peers/peerjs-server) and set `globalThis.SWORM_MEET = { host, port, path, secure }` before the game loads.

## How a game goes

- Pick **EASY, MEDIUM or HARD** in the main menu. Easy sends a handful at a time, medium about twice as many, hard brings swarms of up to 60.
- **Health never grows back.** It carries over from phase to phase. Only the Thick hide upgrade adds some, and a healing banana, one a night, if you ever save up for it.
- Worms come in **phases**, each bigger and faster than the last, with 20 seconds of quiet between them.
- The earth heaves and breaks open where a worm comes out, and it leaves a hole. From that moment it heads for you, round trees, over logs and up trunks. Run far away and it comes up again nearer to you.
- Worms are solid: they shove, cross and pile up on each other. So is the ground: whatever has come up stays up.
- **Skyworms** have wings. They circle you, hover as a warning, then dive.
- All the others only **slither**. They never jump and never hang on to you: they come up to you, lift the front half and bite, then turn
  away and come again. Step back and the bite falls short.
- Only **burrowers** go back under. Watch for the ridge of earth coming at you: where it swells into a mound, one crawls out.
- New kinds join as you go: grubs and crawlers, then skyworms (2), spitters (3), burrowers (4) and brutes (6).
- Every fifth phase is a **boss**: The Writher, Brood Mother, Old Rot. Then they come round again, tougher. It ploughs along the ground at you, then
  rears up out of its hole. Shoot or rip off the glowing sacs.
- Every kill pays a little. **Ripping pays double.** Big worms have to be hurt first.
- Dying keeps your money, weapons and upgrades. Beating a boss lets you start from the phase after it.

## The shop

Three pages of weapons, five levels each, and you carry **two of each page**: guns on your right side, melees on your left, gadgets on your chest.

| Guns | Melees | Gadgets |
|---|---|---|
| Pistol (yours from the start) | Machete (yours from the start) | Worm bombs |
| Uzi | Crowbar: knocks worms out | Land mines |
| Shotgun | Baseball bat: sends them flying | Frost bombs: frozen worms break easily |
| SMG | Katana | Worm bait: they forget about you |
| Flamethrower | Battle axe: cuts through several | Grappling hook |
| AK-47: through two worms | Battle hammer: shakes the ground | Shock coil |
| RPG | | Healing banana: one a night, and nothing else heals |
| | | Auto turret |
| | | Shield dome |

The game is meant to last for weeks:

- **Money is slow.** The first crowbar comes within a quarter of an hour, the RPG after about 19 hours on MEDIUM. Harder modes pay more, because more worms come.
- **Worm hearts.** The best things also cost hearts, and nobody can earn more than ten a day: one for each of the day's **three jobs**, one more for doing all three, and one (two on HARD) for the first of each boss.
- **Golden weapons.** 1,000 kills with a weapon turn it to gold.
- **Ranks**, from Worm food to Sworm legend, for everything you ever earned.
- Nothing punishes a day off. There is no streak to lose and no advertising.

All prices are in `src/arsenal.js`, all pay in `src/phases.js` and `src/jobs.js`. After changing them run `npm test`: it works out how long a player needs for everything, and complains if that gets too short or too long.

## Real money

The last tab of the shop, PACKS, sells coins, worm hearts and three outfits for real money. It only works in the version from the Meta Horizon Store; on the website it says so. In that version the tab is not there until the store names a price for at least one pack. So the game can come out before the packs do, and on the day they go on sale the tab appears by itself.
Coins and hearts can also be earned by playing. The outfits only look different. No lucky boxes, no timers, no pop-ups.

- **What is in a pack**: `src/packs.js`. The word at the start of each line is the item's SKU, and has to be typed exactly the same into Meta's dashboard.
- **What it costs**: set in Meta's dashboard, for every country. The game shows whatever the store answers; the prices in `src/packs.js` are only the ones to begin with.
- **The day it is in the store**: set `STORE.open` to `true` at the bottom of `src/packs.js`, and the website tells people where to get it.
- **Nothing gets lost**: `src/till.js` asks the store at every start what was paid for, and hands over what is missing. `npm test` tries every way it can go wrong, with a make-believe store (`tests/fakestore.mjs`).
- Coins and hearts are kept on the headset they were bought on, like all progress. Outfits come back on any headset with the same Meta account.

## In the Meta Horizon Store

The store app is a small wrapper that opens the website in VR, so **a push to `main` updates the app too**. A new upload is only needed when the wrapper itself changes (icon, name, headsets it runs on).

- It starts at `./?app=quest`. With `?app` the game goes into VR at once and shows a loading picture there (`src/waiting.js`); QUIT closes the app.
- `privacy.html` is the privacy policy the store asks for. Keep it true: when the game starts to store or send anything new, change it.
- `app.webmanifest` holds the name and the icons.
- `tools/store/texts.md` holds every word and answer for the store page.

### Making the app file

```
node tools/quest/get.mjs   <tools folder>                              once per computer: fetches the Android tools
node tools/quest/key.mjs   <key file>                                  once, ever: the creator has this file
node tools/quest/build.mjs <work folder> <tools folder> <key file> --code <number>
```

- The **App ID** (`applicationId` in `tools/quest/twa-manifest.json`) is the number of Sworm in Meta's dashboard. With `0` there the app runs, but cannot sell anything.
- The number after `--code` has to go up with every upload.
- The **key** proves that a new app file comes from the same person as the last one. If it is lost, the store never takes another one. It must not get into this repository.
- `key.mjs` also writes `assetlinks.json`. It has to be at the root of the website the app opens, `https://<website>/.well-known/assetlinks.json`, or the app does not open in VR. The website is set in `tools/quest/twa-manifest.json`. (For `lhpork.github.io` that root belongs to a second repository, `LHpork.github.io`.)
- `build.mjs` ends with a list of checks against Meta's rules. All of them have to say `ok`.
- The headsets it runs on are in `tools/quest/twa-manifest.json` (`devices`). Quest 2 and Quest Pro are left out until somebody has tried how fast it runs there.

### Bringing the app file to Meta

Meta has a tool of its own for this, [`metavr`](https://developers.meta.com/vr/essentials/metavr-share-builds). It signs in with a code, so the creator never hands over a password.

```
npm install -g @meta-quest/metavr       (behind a proxy: NODE_USE_ENV_PROXY=1 in front of every metavr command)
metavr auth login                       shows an address and a code: the creator opens it on their own phone and says yes
node tools/quest/upload.mjs <work folder> <tools folder> <key file> metavr
```

- `upload.mjs` builds the app file with the next version number, uploads it and shows the **private link**. Whoever has the link can join, so it does not belong in this repository.
- It uploads to the app whose App ID is in `twa-manifest.json`. Only `--app new` makes another one.
- A cloud session keeps the sign-in only until its computer goes to sleep. After that it takes a new code.
- Meta's hosts have to be allowed where the network is limited: `auth.meta.com`, `meta.graph.meta.com`, `graph.oculus.com`, `api.oculus.com`, `www.oculus.com`, `securecdn.oculus.com`.
- What only the creator can do, it says and stops: sign up as a developer, make a team, accept Meta's contract.
- The link is for up to 200 people of 18 and older, and ends 90 days after the last upload. Uploading again keeps the same link alive.
- None of this puts the game into the public store. That is a separate step in Meta's dashboard, **Submit for Review**.
- `metavr auth logout` ends the sign-in.

## Code

| File | Job |
|---|---|
| `src/phases.js` | Every worm, boss and phase. **Tune the difficulty here** |
| `src/arsenal.js` | Weapons, gadgets, upgrades and **prices** |
| `src/jobs.js` | The day's jobs, worm hearts, ranks |
| `src/swarm.js` | How worms move, attack, get held and torn. No graphics, so it can be tested alone |
| `src/nav.js` | How worms find the way to you: a map of the distance to each player, spread over every surface |
| `src/crowd.js` | What keeps worms from passing through each other, and lets them pile up |
| `src/wormview.js` | Draws every worm as one smooth ringed tube, and the skyworms' wings |
| `src/burrows.js` | The broken earth: mounds, holes, and the ridge above a burrower |
| `src/gore.js`, `puffs.js` | Blood, stains, chunks; smoke, fireballs and blood in the air |
| `tools/vfx/` | The scripts that made the pictures for skin, blood and fire. The game does not need them to run |
| `src/armoury.js` | What you carry: holsters, triggers, recoil, swings |
| `src/gadgets.js` | Bombs, mines, frost, bait, coil, turret, dome and the grappling hook |
| `src/arms.js` | Loads and draws the weapon models |
| `tools/arms/` | The scripts that built the weapons in Blender. The game does not need them to run. Start with `get.py` |
| `src/game.js` | Ties a fight together: money, health, lights, wrist panel, messages |
| `src/locomotion.js` | Arm movement. All the feel is in `TUNING` at the top |
| `src/colliders.js`, `terrain.js` | Collision world, ground, edge of the map |
| `src/layout.js` | What stands where in the forest, and what hands and worms can touch |
| `src/forest.js` | Draws it: ground, moon, sky, water, light. The rest is in the four files below |
| `src/timber.js`, `foliage.js`, `stones.js` | Trunks, roots and logs; leaves, ferns and grass; rocks, mushrooms and boards |
| `src/surfaces.js`, `textures.js` | How scanned bark, earth and rock take the light, moss and wet; loading the pictures |
| `tools/forest/` | The scripts that made the forest pictures from free scans. The game does not need them to run |
| `src/avatar.js`, `limbs.js` | What a monkey does: arms, elbows, fingers, eyes, nose, tail. The sums behind it are in `limbs.js` |
| `src/ape.js` | What it is made of: skin, fur, dyes |
| `src/grips.js` | How a hand holds each weapon. Worked out by a script, not typed in |
| `src/wardrobe.js` | Hats and faces |
| `tools/monkey/` | The scripts that shape and paint the monkey, and (`grips/`) close its hands round every weapon. The game does not need them to run. Start with `build.sh` |
| `src/cosmetics.js`, `shop.js` | Outfits; the player's money, levels and purchases |
| `src/packs.js`, `till.js` | What real money can buy, and how it is paid for and handed over |
| `tools/packs/` | The scripts that made the pictures of the packs. The game does not need them to run |
| `tools/store/` | The icon, covers and screenshots for the store page, made by the game itself; the words that go with them |
| `tools/quest/` | Packs the app file for the Meta Horizon Store |
| `src/input.js` | Headset input, and the fake arms for screens |
| `src/menu.js`, `settings.js` | Menus and saved settings |
| `src/waiting.js` | What you see in VR while the forest is being made, when Sworm starts from its icon |
| `src/owner.js` | The creator's name, for the credits and the copyright notice |
| `src/audio.js` | The night, worms, weapons and wet things: every sound but the music, made in code |
| `src/score.js` | The music: which instrument plays what, and when. Nothing rough or buzzing is allowed on a menu |
| `tools/music/` | The script that cut and tuned the recordings of real instruments in `assets/music.mp3`. The game does not need it to run |
| `src/lobby.js` | Finding a lobby, codes, connections, taking over from a host |
| `src/coop.js`, `wire.js` | Sharing one swarm between players; packing it small |
| `src/voice.js` | Talking: who is connected to whom, muting, and your own microphone |
| `src/net.js` | Puts the other monkeys on screen and joins the parts above |
| `server.mjs` | A small web server for trying changes on this computer |

## Tests

`npm test` runs movement, monkey, shop, economy, worm, crowd, shared-swarm, voice, music, ground (nothing sinks in, nothing jerks or trembles) and forest tests (nothing floats, nothing grows through anything else) without a browser. `test:vr`, `test:combat`, `test:weapons`, `test:shop`, `test:screen`, `test:modes`, `test:sound`,
`test:net` and `test:hosted` (each with `npm run`) play the real page in an emulated Quest 3, on a screen, online with
several players (and 20 bare connections, and three who really talk to each other through pretend microphones), and as a plain website. `test:shop` also buys every kind of pack in a make-believe store, and starts the game from its icon. These need
Playwright and Chromium.

## Who owns it

Created by lhpork. © 2026 lhpork. All rights reserved. You are welcome to play it and read the code, not to copy or re-upload it: see
`LICENSE`. three.js, PeerJS and the Lilita One font keep their own licences. The forest and some of the weapons start from free (CC0) scans by Poly Haven, the monkey from the free (CC0) MakeHuman body, blood stains and flesh from free (CC0) pictures by Dino0040,
ExileGL and cron on OpenGameArt. The music is played on free (CC0) recordings of single notes by Versilian Studios.

## Not done yet

- **Not tried on a real headset.** Comfort, arm feel, frame rate, how hard it is and how it sounds need a person in a Quest.
- **Online play has only been tried between browsers on one computer**, with up to 20 connections. Real players on real networks are the next test.
- **The music was balanced by measuring it, not by ear.** How loud it should be next to the worms and weapons needs somebody who listens.
- **Voice chat has only been tried with pretend microphones.** Echo, loudness and the browser's question about the microphone need real headsets.
- **How long everything takes to earn is worked out, not played.** If it feels too slow or too fast, change the prices.
- Weapons need controllers; hand tracking is not supported.
- **Nobody has paid with real money yet.** Buying has only been tried with a make-believe store. Meta's own store can be tried once the app is in its test channel.
- Saves live in the player's own browser: they do not follow someone to another device, and a determined player could edit them.
