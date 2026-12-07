# Lucky Palace 🎰

A private, just-for-fun casino app for Grandma. It has the bright lights, wins and bonuses of the casino apps she loves, but **no real money anywhere**:

- No store, no payment screens, no ads, no sign-ups, no links that leave the app.
- Coins never run out. If she runs low, the Piggy Bank refills her for free.
- No accounts or personal information. Everything is saved on her phone.

It's a separate project from the Press Play Media storefront, and it contains no payment code.

## What's inside

**Six slot machines.** New ones unlock as she levels up:

| Machine | Unlocks | Special feature |
|---|---|---|
| Lucky 7s Classic | Level 1 | 3-reel Vegas classic, 2X/3X multiplier wilds, Lucky Wheel bonus |
| Diamond Deluxe | Level 1 | Whole-reel stacked wilds, free spins where every win pays ×3 |
| Golden Horseshoe | Level 3 | Hold & Spin coins with MINI / MINOR / MAJOR / GRAND jackpots |
| Vegas Nights | Level 5 | 243 ways to win, free spins with 2X/3X/5X wilds that multiply together |
| Cherry Jubilee | Level 8 | Fruit classic, Prize Pick bonus (pick gifts until COLLECT) |
| Royal Fortune | Level 12 | Crown wilds expand to fill the reel and stay put during free spins |

All machines have win lines that light up, near-miss "tease" reels, Big / Huge / Mega / Epic win celebrations with coin showers, a paytable (ⓘ button), bet levels that unlock with her level, and an optional Auto spin.

**Klondike Solitaire.** Tap a card to move it to the best spot, or drag it. Unlimited Undo, Hint (glows the card and where it goes), Draw 1 or Draw 3, "Finish for me!" auto-complete, and a card-cascade win celebration. Her game is saved if she leaves partway through.

**Progress & rewards.** Levels and XP with level-up celebrations. A daily bonus wheel with a 7-day streak multiplier. Free coins every 2 hours. Coins for every solitaire win.

**Shop & My Home.** She can spend her coins on 16 profile pictures, 7 frames, 7 card backs and 6 table colors. She can also decorate her home base with 50+ items: five house upgrades from a Cozy Cottage to a Royal Palace, window views, pets that talk when tapped, furniture, music, lights, and cars, a yacht and a helicopter for the driveway.

**For the family.**
- **Messages & gifts:** messages you add to `family.json` pop up as an envelope when she opens the app, with an optional coin gift.
- **Family Corner:** tap her picture (top left), then 🔒 Family Corner at the bottom. The PIN is set in `family.json` (default `1234`). It shows when she last played, minutes played per day for the last 14 days, her level, biggest win, favorite machine, solitaire record and more. From there you can also give coins, change her name, text size (up to "Huge"), sound and auto-spin, turn on a gentle break reminder, back up or restore her progress, or erase everything.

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

- `node grandma-casino/tools/sim.mjs` plays 300,000 simulated spins per machine and prints how much each one pays back. Each machine is tuned to 92–99% (the `payScale` in `js/slots/machines.js`). Free bonuses and refills come on top.
- `node grandma-casino/tools/sol-check.mjs` plays hundreds of solitaire games by following Hint, to check that the rules never break.
- `node grandma-casino/tools/make-icons.mjs` redraws the home-screen icons.

When you change app files, bump `VERSION` in `sw.js` so phones fetch the new files right away.
