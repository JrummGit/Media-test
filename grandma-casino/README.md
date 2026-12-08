# Lucky Palace 🎰

A private, just-for-fun casino app for Grandma. It has the bright lights, wins and bonuses of the casino apps she loves, but **no real money anywhere**:

- No store, no payment screens, no ads, no sign-ups, no links that leave the app.
- Coins never run out. If she runs low, the Piggy Bank refills her for free.
- No accounts or personal information. Everything is saved on her phone.

It's a separate project from the Press Play Media storefront, and it contains no payment code.

## What's inside

**Twelve slot machines.** New ones unlock as she levels up. Each has its own cabinet, colors and lettering (a wood-plank saloon, a black neon lounge, a checkerboard diner, a boardwalk with a striped awning, an underwater lagoon, a candy-cane sweet shop, a night sky with a moving aurora, a garden lattice, a mahogany-and-brass explorer's desk), and the higher machines bring new ways to play so it never feels the same:

| Machine | Unlocks | What makes it different |
|---|---|---|
| Lucky 7s Classic | Level 1 | 3-reel Vegas classic, 2X/3X multiplier wilds, Lucky Wheel bonus |
| Diamond Deluxe | Level 1 | Whole-reel stacked wilds, free spins where every win pays ×3 |
| Golden Horseshoe | Level 3 | Hold & Spin coins with MINI / MINOR / MAJOR / GRAND jackpots |
| Vegas Nights | Level 5 | 243 ways to win, free spins with 2X/3X/5X wilds that multiply together |
| Cherry Jubilee | Level 8 | Fruit classic, Prize Pick bonus (pick gifts until COLLECT) |
| **Garden State Boardwalk** | Level 10 | New Jersey! Jersey tomatoes, blue crabs, boardwalk pizza, salt-water taffy and a Ferris wheel wild. 3+ tickets start a **Skee-Ball** bonus: she rolls 3 to 5 balls up the lane and the little holes at the top pay the most |
| Royal Fortune | Level 12 | Crown wilds expand to fill the reel and stay put during free spins |
| Pearl Lagoon | Level 15 | **Walking wilds:** sea-turtle wilds swim one reel left and give a free respin until they swim off, plus Hold & Spin jackpots |
| Sweet Shoppe | Level 20 | **Tumbling reels:** winning candies pop and new ones drop in, and each tumble raises the multiplier ×2, ×3, ×5, ×8. Sweet Pick bonus |
| Northern Lights | Level 25 | 243 ways to win. **Climbing multiplier** free spins: starts at ×1 and goes up after every win, all the way to ×10 |
| Garden Party | Level 30 | **Mystery buds:** sprouts land, then all bloom into the same flower or a wild. Free spins have extra buds and pay ×2 |
| Around the World | Level 40 | The grand finale: globe wilds expand to fill the reel; 3 planes start **World Trip**, a board game where she rolls the dice and flies city to city collecting prizes and multipliers, with Monte Carlo as the jackpot |

**Leveling pace.** Each spin earns 8 to 28 XP depending on the bet size, so big bets help a little but can't race through the levels. If she plays a few hundred spins a day, she reaches Level 12 in a few days, Level 30 in about a month and Level 40 in about two and a half months. Bigger bets unlock along the way: up to 2.5M by Level 12, 5M at Level 20 and 10M at Level 30.

**The Grand Tour.** A trip around the world in 20 stops, from Atlantic City to Paris to Tokyo and back to Las Vegas. Everything she plays earns travel miles (a spin is 1–2, a solitaire or Word Search win 40, a finished painting 60, a bonus game 15), and the trip is sized to take about 3 months. Each stop sends a postcard, a coin prize and a souvenir for her collection. Every 5th stop (Hollywood, London, Monte Carlo and the Las Vegas finale) unlocks a surprise message from the family that stays in her mailbox. When she finishes, she can go around again with bigger prizes. The lobby shows her next stop and how close she is; tap it for the route map and her souvenirs.
- To change a milestone message, or add a voice memo to one, add `tourMessages` to `family.json`: `"tourMessages": { "5": { "from": "Joey", "text": "...", "audio": "voice/joey-hollywood.m4a" } }`. Stops 5, 10, 15 and 20 have messages.

All machines have win lines that light up, near-miss "tease" reels, Big / Huge / Mega / Epic win celebrations with coin showers, a paytable (ⓘ button), bet levels that unlock with her level, and an optional Auto spin.

**Klondike Solitaire.** Tap a card to move it to the best spot, or drag it. Unlimited Undo, Hint (glows the card and where it goes), Draw 1 or Draw 3, "Finish for me!" auto-complete, and a card-cascade win celebration. Her game is saved if she leaves partway through.

**Blackjack 21.** Six-deck shoe, dealer stands on all 17s, blackjack pays 3 to 2. She can double down on any two cards and split a pair once (split aces get one card each). The 💡 button explains the rules between hands and, during a hand, lights up the move a card expert would make. Wins count toward her missions and stats.

**Art Room (color by number).** Eight pictures to paint: a heart, a teacup, a rose, a cottage, a sailboat, lucky sevens, a Christmas tree and a puppy. Each picture starts as a faint gray ghost with a number in every square. She taps a color, the squares with its number light up, and tapping one paints every touching square of that number with a little ripple, so big areas fill in one tap (sliding a finger works too). Tapping the wrong number gently points her to the right color. 🔍 Bigger makes the squares larger, and 💡 makes the last few glow. A finished painting shines, pays coins and XP and hangs in her gallery; she can paint it again for a smaller reward. Progress is saved as she paints. Add pictures in `js/art-pictures.js`: each one is a little grid of letters plus a list of colors.

**Word Search.** 13 themed puzzles (Las Vegas, Grandma's Kitchen, Christmas, Birds, Card Games, Pets and more) at Easy, Medium and Hard. Tap the first letter and then the last, or slide a finger across. A Hint button makes a word's first letter glow, and solving a puzzle pays coins and XP. Add or change word lists in `js/words-rules.js`.

**The pups: Baci, Kiba, Max and Puck.** The family dogs take turns popping in, picked at random and never the same dog twice in a row. They say hello the first time each day, cheer on big wins, bonus games, level-ups and solved puzzles, offer encouragement after a run of quiet spins, and drop in with a little love every few minutes of play. Each pup has a few lines of their own and their own bark (Max yips, Puck has a scruffy ruff). Tap a pup for a bark and a burst of hearts. All four pictures are free profile pictures. Pop-ups can be turned off in her profile or the Family Corner. To add another pet, put its picture in `img/` and add it to `DOGS` in `js/baci.js` and to the avatars in `js/catalog.js`.

**The Beauty Counter & My Vanity.** A department-store cosmetics counter (Shop → The Beauty Counter) with 35 products from made-up brands: lipsticks, perfumes, nail lacquers, compacts, eye palettes, skincare and vanity treasures like a pearl strand. Each product is drawn in its own colors. She can try a tester (a lipstick swatch on the back of the hand, a spritz of perfume), there's a 30%-off Today's Special, and every third purchase comes with a free gift, just like the real counters. Purchases go into **My Vanity** (from My Home): a vanity table with her picture in the mirror, her newest treasures on top and glass shelves for each collection. Completing a collection pays a coin bonus. Four vanities to own: Cozy, French Provincial, Hollywood Star (with light bulbs) and Royal Velvet. Products and prices are in `js/beauty.js`.

**Progress & rewards.** Levels and XP with level-up celebrations, plus VIP tiers (Bronze → Silver → Gold → Platinum → Diamond → Royal) shown next to her level. A daily bonus wheel with a 7-day streak multiplier and a rare MEGA slice that opens a second, bigger wheel. A treasure chest that fills with coins every 2 hours. Coins for every solitaire win.

**Casino music.** Six original background tunes (lounge jazz, disco, big-band brass, bossa nova, a boogie shuffle and a ballroom slow dance) rotate every couple of minutes. They're played live by a little synthesizer band in the app, so there are no music files. The music dips during big wins so the fanfare shines. She can turn it off or skip to the next song in her profile; you can also turn it off in the Family Corner.

**The sparkle.** Chasing marquee light bulbs, shiny gold lettering, light rays, floating theme decorations and screen flashes and shakes on big wins. Each slot machine has its own themed cabinet and name sign.
- **Grand Jackpot:** a growing jackpot ticks up on the lobby's marquee sign. Every spin adds to it.
- **Mystery Jackpot:** any spin can surprise her with a coin-pick game for the MINI, MINOR, MAJOR or GRAND jackpot.
- **Lucky Meter:** fills a bit with every spin. When it's full, she spins the Lucky Bonus wheel.
- **Daily Missions:** three new goals every day (spin 60 times, win a bonus game, win at solitaire…). Each one opens a treasure chest, and finishing all three opens the Master Chest.

The machines are tuned to pay back a little more than she bets (about 103–110% including the jackpots and meter, checked with `tools/sim.mjs`). She'll see her balance creep up, and there's always the free refill if she ever runs low.

**Shop & My Home.** She can spend her coins on 16 profile pictures, 7 frames, 7 card backs and 6 table colors. She can also decorate her home base with 50+ items: five house upgrades from a Cozy Cottage to a Royal Palace, window views, pets that talk when tapped, furniture, music, lights, and cars, a yacht and a helicopter for the driveway.

**For the family.**
- **Messages & gifts:** messages you add to `family.json` pop up as an envelope when she opens the app, with an optional coin gift.
- **A daily love note:** every morning a new note lands in her mailbox from a different family member, taking turns (Shell, Jeff, Jordan, Lex, Rachel, Lori, Joey), each with a coin gift. The notes are written into the app (`js/daily-notes.js`), so they arrive automatically with nothing to send. If she misses a few days, the notes wait for her (up to a week). Set the people, their order and what each one calls her in `dailyFamily` in `family.json`. Set `"dailyNotes": false` to turn them off. Messages you write yourself in `messages` still arrive as well.
- **Voice messages:** a letter can carry a family member's voice. It shows a big pink ▶️ button and plays as soon as she opens the envelope, with the music turned down while it plays. There are three ways to add one:
  1. **On her phone:** Family Corner → 🎙️ Record a voice message. Pick who it's from, record (up to 2 minutes) or choose a Voice Memo file, listen back, and tap "Put it in her mailbox now". These recordings live only on her phone and aren't part of the backup code.
  2. **From anywhere:** record a Voice Memo (or use the Download button in the recorder), put the file in a `voice/` folder next to `index.html`, and add `"audio": "voice/your-file.m4a"` to a message in `family.json`.
  3. **With the daily notes:** give someone in `dailyFamily` a list of clips, like `"voices": ["voice/joey-1.m4a", "voice/joey-2.m4a"]`, and their daily notes take turns using them.
- **Voice Messages library:** every voice message she receives is saved for good, even after the letter itself leaves the mailbox. "🎙️ Listen to all voice messages" (in the lobby and at the top of the mailbox) lists them newest first, with a button for each person so she can pick, say, all of Joey's. The same recording is only listed once.
- **Family Corner:** tap her picture (top left), then 🔒 Family Corner at the bottom. The PIN is set in `family.json` (default `1234`). It shows when she last played, minutes played per day for the last 14 days, her level, biggest win, favorite machine, solitaire record and more. From there you can also give coins, change her name, text size (up to "Huge"), sound and auto-spin, turn on a gentle break reminder, back up or restore her progress, or erase everything.

## Her progress

Her coins, level, purchases, home, missions and stats are saved on her phone after every action. They're still there when she closes the app or restarts the phone. To keep them safe:
- **Add it to her Home Screen** (see below) and open it from that icon. Safari can clear saved data for websites that aren't opened for a few weeks, but Home Screen apps are kept.
- Progress lives on that one phone, in that one browser. Clearing Safari's history and website data erases it, and a new phone starts fresh.
- **Back it up:** Family Corner → Backup gives you a code. Save it somewhere (a text to yourself is fine). Restore pastes it back on any phone.

## Sending Grandma a message

Edit `family.json` and add an entry to `messages`. Each one needs a new, unique `id`:

```json
{
  "id": "xmas-2026",
  "from": "Jordan",
  "date": "2026-12-25",
  "text": "Merry Christmas Grandma! ❤️",
  "giftCoins": 10000000
}
```

Commit it. If the app is on Vercel it redeploys by itself, and she sees the envelope the next time she opens the app. `giftCoins` is optional. You can also change `grandmaName` (used in greetings) and `familyPin` here.

## Putting it on her iPhone

1. **Deploy it** as its own Vercel project (it's a plain static site, no build step):
   - Vercel → Add New → Project → import this repository.
   - **Root Directory:** `grandma-casino`. **Framework Preset:** Other. Leave the build command empty.
   - If the app lives on a branch that isn't the repository's default, the folder won't show up during import. Import anyway, then in Settings set the Root Directory, push any commit to the app's branch (Vercel deploys it), and set Settings → Environments → Production → Branch to that branch.
   - Deploy, and you'll get a link like `https://lucky-palace-xxxx.vercel.app`.
2. **On her iPhone,** open the link in **Safari**, tap the **Share** button, then **Add to Home Screen**. It gets its own "Lucky Palace" icon and opens full-screen like a real app.
3. Open it once from the home-screen icon while online. After that it works even with poor Wi-Fi.

Her progress lives on her phone. If she gets a new phone, use **Family Corner → Copy backup code** on the old one and **Restore** on the new one.

## Running it locally

```bash
cd grandma-casino
python3 -m http.server 8765    # then open http://localhost:8765
```

## Tools

- `node grandma-casino/tools/sim.mjs` plays 300,000 simulated spins per machine (`node tools/sim.mjs 100000 candy,world` for just some) and prints how much each one pays back. Each machine is tuned to about 103–110% (the `payScale` in `js/slots/machines.js`). Free bonuses and refills come on top.
- `node grandma-casino/tools/sol-check.mjs` plays hundreds of solitaire games by following Hint, to check that the rules never break.
- `node grandma-casino/tools/make-icons.mjs` redraws the home-screen icons.

When you change app files, bump `VERSION` in `sw.js` so phones fetch the new files right away.
