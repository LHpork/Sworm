# What to type into the Meta Horizon Store

The answers describe the game as it is today. When the game changes, change them here and in the dashboard.

## Name

Sworm

## Short description

You are a monkey with long arms, an old pistol and a forest full of worms. Climb, shoot and rip your way through the swarm, alone or with friends.

## Long description

The forest is full of worms, and all of them are coming for you.

In Sworm you are a proboscis monkey. You have no legs, so your arms do everything: push off the ground to run, grab a trunk and pull to climb, reach to your hip for a weapon.

The worms come in phases, and each phase brings more. They slither over roots, up trees and over each other. Then you get twenty seconds of quiet, and the ground starts to move again. Your health does not grow back.

USE YOUR HANDS
• Aim, swing and reload yourself.
• Grab a worm, take it in both hands and tear it apart. Ripping pays double.
• 22 weapons and gadgets, from a machete to an RPG: shotgun, AK-47, flamethrower, katana, battle axe, land mines, frost bombs, a grappling hook, an auto turret and more. Each has five levels.

KNOW YOUR WORMS
• Grubs and crawlers come in crowds.
• Skyworms circle over your head, then dive.
• Spitters get you from a distance.
• Burrowers dig towards you. Watch for the ridge in the earth.
• Brutes take a lot of killing.
• Every fifth phase is a boss: The Writher, Brood Mother or Old Rot.

ALONE OR TOGETHER
• Up to 20 players in one lobby, all against the same swarm.
• Join an open lobby, or start a private one and give your friends its four-letter code.
• There is no voice chat, no text chat and no typed names.

THERE IS ALWAYS SOMETHING TO SAVE FOR
• Every kill earns worm money for weapons, upgrades, fur, hats and faces.
• Three jobs a day earn worm hearts for the best gear.
• 1,000 kills turn a weapon to gold.

EASY, MEDIUM OR HARD
Easy sends a handful of worms at a time. Hard sends up to 60.

COMFORT
You run, climb and jump with your arms, so this is an intense game. You can choose snap turning or smooth turning, darken the edges of the picture while you move, and turn down the blood.

FREE TO PLAY
Everything that helps you in a fight can be earned by playing. If you like, you can also buy worm money, worm hearts and three outfits. The outfits only change how you look. There are no adverts and no lucky boxes.

GOOD TO KNOW
You need both controllers. You need the internet for the first start, for playing online and for buying packs.

## What is new

The first version of Sworm.

## Boxes to pick from

| Question | Answer |
|---|---|
| Category | Games |
| Genres | Action, Horror, Shooter (pick the nearest ones in the list) |
| Player modes | Single player, Multiplayer, Co-op |
| How people play | Sitting or standing |
| Controllers | Touch controllers (hand tracking does not work) |
| Headsets | Quest 3, Quest 3S |
| Comfort | Intense |
| Internet | Needed |
| Price | Free, with in-app purchases |
| Language | English |
| Age group | Teens and adults (13 and over) |
| Privacy policy | https://lhpork.github.io/Sworm/privacy.html |
| Website | https://lhpork.github.io/Sworm/ |
| Support | A new email address made only for the game. Everybody can see it. |

## Age rating questions

| Question | Answer |
|---|---|
| Violence | Yes. Against giant worms, never against people. Players cannot hurt each other. |
| Blood | Yes, a lot. Worms bleed, burst and can be torn apart by hand. A setting turns it down. |
| Weapons | Yes. Guns, blades, explosives, a flamethrower. |
| Fear, horror | Yes. A dark forest, giant worms coming out of the ground, sudden attacks. |
| Sex, nudity | No |
| Bad language | No |
| Alcohol, drugs, tobacco | No |
| Gambling, lucky boxes | No |
| Players meet each other | Yes. They see and fight beside each other. They cannot talk or write to each other. |
| Players share content | No |
| Shares where somebody is | No |
| Sells things for real money | Yes: worm money, worm hearts, outfits |
| Web browser or search inside | No |

## Data use

Ask for one thing only: **In-app purchases and/or downloadable content**.
Reason, if it asks for one: Players can buy worm money, worm hearts and outfits. The game reads which packs were bought, to hand them over.

## Things to sell

The SKU has to be typed exactly like this. "Used up" is called *consumable* in the dashboard, "stays" is called *durable*. What each one contains is in `src/packs.js`.

| SKU | Name | Kind | Price | Description |
|---|---|---|---|---|
| coins_small | Handful of coins | Used up | $0.99 | 2,500 worm money for the shop. |
| coins_medium | Bag of coins | Used up | $4.99 | 15,000 worm money for the shop. |
| coins_large | Bucket of coins | Used up | $9.99 | 35,000 worm money for the shop. |
| coins_huge | Chest of coins | Used up | $19.99 | 80,000 worm money for the shop. |
| hearts_small | Worm hearts | Used up | $1.99 | 5 worm hearts for the best weapons and gadgets. |
| hearts_large | Jar of hearts | Used up | $5.99 | 20 worm hearts for the best weapons and gadgets. |
| outfit_wormking | Worm King | Stays | $3.99 | An outfit: royal fur, a crown of worms and wormskin hands. |
| outfit_nighthunter | Night Hunter | Stays | $3.99 | An outfit: shadow fur, goggles and glowing hands. |
| outfit_gravemonkey | Grave Monkey | Stays | $4.99 | An outfit: bone fur, horns, a skull face and bone hands. |

## Pictures

`node tools/store/art.mjs http://localhost:8080/ <folder>` draws the icon, the covers and the logo.
`node tools/store/shots.mjs http://localhost:8080/ <folder>` takes the five screenshots.
`python tools/store/finish.py <folder>` gets them ready to upload.

| Picture | Size | File |
|---|---|---|
| Icon | 1024 × 1024 | icon.png |
| Cover, landscape | 2560 × 1440 | hero.png |
| Cover, square | 1440 × 1440 | square.png |
| Cover, portrait | 1008 × 1440 | portrait.png |
| Hero cover | 3000 × 900 | wide.png |
| Logo, see-through | any | logo.png |
| Screenshots, exactly five | 2560 × 1440 | swarm, boss, friends, climb, shop |

Meta wants screenshots that were taken inside a headset. These five come from the real game, but from a pretend headset and with the scene set up for the photo. Use them until there are real ones.
