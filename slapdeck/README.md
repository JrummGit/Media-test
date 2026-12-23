# Slapdeck

A card-driven arcade hockey game for phones and computers. You coach: each shift you draw cards, spend Energy, pick a game plan, then watch 14 seconds of pixel-art hockey play out. It is separate from the shop in the rest of this repository and shares no code with it.

## Play

```bash
cd slapdeck && npm install && npm start   # http://localhost:8080
```

- **Season:** a roguelite run. Choose a coaching style, climb a branching map, win cards and power-ups, train your skaters, beat the Cup final. Each Cup opens a tougher division.
- **Quick game:** any club, four difficulties, using your own 12-card deck.
- **Play a friend:** room codes for two devices (others can join to watch), or pass one phone back and forth.
- **My team / My decks:** names, looks, jerseys, stats and traits; three deck slots; teams travel as share codes.

Teams, decks and seasons are saved in the browser, on that device only.

## Playing friends online

`server.js` must run somewhere your friends can reach: any host that runs Node and allows WebSockets (it reads `PORT`). It only relays picks. Vercel's serverless functions, where the shop runs, are not a fit. The game also runs as a Claude artifact, where rooms use the page's own live connection instead.

## How it fits together

| File | What it does |
|---|---|
| `js/sim.js` | The hockey. No graphics; same seed and picks always give the same match |
| `js/ai.js` | Skater decisions, and how computer coaches choose cards |
| `js/cards.js` | Every card, power-up, game plan and starting deck |
| `js/teams.js` | Clubs, traits and appearance options, and cleaning of teams from other people |
| `js/run.js` | Season map, rewards, shop, events |
| `js/sprites.js`, `js/render.js` | Pixel sprites drawn from small 3D figures, and the rink |
| `js/match.js`, `js/main.js` | The match screen and the menus |
| `js/net.js`, `server.js` | Rooms |

Online, both devices run the whole match themselves and only exchange picks. That works only if they compute identical results, so `sim.js`, `ai.js` and `cards.js` must use `dmath.js` for trigonometry and never touch `Math.random`, clocks or anything on screen. A test enforces this. Computer coaches do use `Math.random`, because their picks are recorded like a person's.

## Adding a card

Add an entry to `CARDS` in `js/cards.js`, and a value to `WORTH` in `js/ai.js` so computer coaches rate it. Then check its strength:

```bash
npm test
node tools/cardpower.js 100 yourcard   # goals per game it adds
npm run balance                        # decks and clubs against each other
node tools/season.js                   # how often a decent coach wins the Cup
```

Rough targets for a card played every shift: about +1 goal per game at 1 Energy, +2 at 2.
`node test/online.e2e.mjs` plays a full online game in three browsers (needs Playwright and a running server).
