# Press Play Media

A custom storefront for vintage VHS tapes, cassettes and CDs. Shoppers browse real racks (a VHS wall, a cassette spinner and a CD crate), pull a case out, and flip it front, spine and back using the seller's own scans.

The hockey card game in [`slapdeck/`](slapdeck/README.md) is a separate project that lives in this repository.

## Status

| Phase | What | State |
|---|---|---|
| 1 | Foundation: Next.js, Tailwind, Supabase schema, seed catalog | ✅ |
| 2 | Browse experience: shop floor, three racks, 3D flip inspector, filters, grid fallback, cart | ✅ |
| 3 | Stripe Checkout (Apple Pay / cards), flat shipping, holds, webhooks, order emails | ✅ (test mode) |
| 4 | Admin: phone-first listing upload, orders, Claude autofill, Etsy drafts | in progress (Etsy CSV import next) |
| 5 | Shopper personalization ("Tune in", local signals, ranking) | |
| 6 | Trend agent (weekly pop-culture report + promotions) | |
| 7 | Launch polish: SEO, OG images, domain, policy pages | |

## Run it locally

```bash
npm install
npm run dev        # http://localhost:3000
```

With no environment variables set, the shop uses the fictional sample inventory in `data/seed.ts`, with generated cover art in `public/seed/` (`npm run seed:art` regenerates it). Copy `.env.example` to `.env.local` to connect real services.

## Shareable preview

`npm run preview:build -- out.html` bundles the shop, with sample inventory and no checkout, into one self-contained HTML file. It uses the same view components (`components/views/*`) with small stand-ins for `next/link` and `next/navigation` (`preview/shims/`), and routes through `#hash` names.

## Payments (Stripe)

Checkout uses Stripe's hosted page, so Apple Pay, Google Pay and cards show up automatically on supported devices, and no card data ever touches this site.

1. In the Stripe Dashboard (test mode), copy the secret key (`sk_test_…`) into `STRIPE_SECRET_KEY`.
2. Add a webhook endpoint at `https://<your-site>/api/stripe/webhook` for these events: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed` and `checkout.session.expired`. Put its signing secret in `STRIPE_WEBHOOK_SECRET`.
3. Pay with test card `4242 4242 4242 4242`, any future expiry and any CVC.

How it works:
- Shipping is a flat rate, $4.50 plus $1 per extra item, US only. It's set in `lib/shipping.ts`.
- Prices always come from the catalog on the server, never from the browser.
- When checkout starts, the items go on hold for 30 minutes (the Checkout Session's lifetime) so two people can't buy the same tape. A paid session marks them sold. An expired or cancelled one puts them back on the shelf.
- Holds need Supabase. With the sample catalog, checkout still works but nothing is reserved.
- The order is recorded and a confirmation email goes out, through Resend if `RESEND_API_KEY` is set, otherwise the email is skipped and logged.

## Previews (sound and screen)

Pulling a case shows a player under it. Nothing plays until the shopper taps Play, and only one clip plays at a time.
- **Cassettes:** a tape deck whose reels wind as the clip plays.
- **CDs:** a disc that slides out and spins, with an LCD panel.
- **VHS:** a CRT television.

Sample items use original tunes and footage generated in the browser (`components/players/generated/`). Real listings will use official sources, matched in the admin and approved by you (Phase 4):
- **Music:** Apple's 30-second preview clips, with the attribution and link Apple requires.
- **Film:** official trailers from TMDB, played in YouTube's privacy-enhanced embed. Nothing is drawn over YouTube's player, which its rules require.

## Etsy-only mode (the default)

Out of the box, this site is a private workbench for listing on Etsy:
- **Public shop off:** every public page sends visitors to the back room's sign-in, and the shop's checkout and Stripe endpoints answer 404.
- **Back room built around Etsy:**
  - The listings list shows whether each item is **On Etsy** or **Not sent**.
  - The form drops shop-only fields (genres, shop tags, staff pick, the 3D preview).
  - Items are saved as private drafts until you send them to Etsy.

To bring back the full Press Play storefront, set `SHOP_MODE=website` in Vercel and redeploy. The setting is read when the site is built, so changing it needs a new deploy.

## Listing from photos (Claude autofill + Etsy)

In the back room, a new listing goes like this:

1. Take the front and back photos (and the spine for VHS). Pick the condition and jot any notes ("tested, plays great", "rental sticker on spine").
2. Tap **✨ Fill in from photos**. Claude reads the case and fills in the title, artist or studio, year, genres, tags, a suggested price, and an Etsy title, description and 13 tags. It also lists anything it guessed so you can check it. Your condition, sealed and notes are never changed.
3. Check it over, then **Publish to my shop** and/or **Save + send to Etsy as a draft**. The Etsy draft gets the photos too. Open it in Etsy and publish it there, so nothing goes live on Etsy without you.

**Your rules** live in **Settings**: pricing rules in plain English, title and description style, and a sign-off that's added word for word to every Etsy description. Autofill follows them every time.

Setup:
- **Claude:** add `ANTHROPIC_API_KEY` (from console.anthropic.com). Each autofill reads 2–3 photos and costs a few cents.
- **Supabase:** run `supabase/migrations/0006_autofill_and_etsy.sql`.
- **Etsy:**
  1. At etsy.com/developers, create an app. Add the callback URL `https://<your-site>/api/etsy/callback`. If `NEXT_PUBLIC_SITE_URL` is set, it must match that address.
  2. Put the app's keystring and shared secret in `ETSY_KEYSTRING` and `ETSY_SHARED_SECRET`.
  3. In **Settings → Connect Etsy shop**, approve access. Then pick a processing time, and a shipping profile and Etsy category for each format, and save.

Notes:
- Etsy only allows resale of **vintage** items, meaning 20 or more years old. Anything newer can be sold in your own shop but not sent to Etsy.
- Editing a listing here after it's on Etsy doesn't change the Etsy copy. Edit that one on Etsy.
- Etsy access tokens refresh on their own. If the connection ever lapses (about 90 days unused), reconnect it in Settings.

## Dashboard

In Etsy-only mode, the back room opens on a dashboard read live from Etsy. It shows:
- **What needs doing:** orders to ship, drafts waiting on Etsy, and items saved here but not sent.
- **Sales:** this month against last month, and all time (sales, orders, items sold, estimated profit).
- **Inventory:** active listings, stock value, sold out, and how many were listed this month.
- **Recent sales.**

It also has buttons for **+ New listing** and your Google Sheet. Paste the sheet's address in Settings to link it. The listings list is under **LISTINGS**.

- **Possible duplicates:** active or draft listings that look like the same item under different titles. "Not the same" hides a pair for good.
- **Slow movers:** active listings with no sale in 6+ months, and what auto-renewing them costs ($0.20 every four months each).

The new-listing form also checks the shop after autofill (or with **Check Etsy for this title**) and lists any listing that looks like the same item, including sold-out ones and what they sold for.

### Helping slow movers sell

**✨ Get suggestions to help these sell** on the dashboard opens `/admin/slow-movers`. Pick up to 8 listings and Claude suggests a lower price, a better title and fuller tags (and, for cheap items nobody wants, turning off auto-renew), using your pricing rules, the listing's favorites and age, and what similar items in your shop sold for. Nothing changes on Etsy until you tick the changes you want and apply them, and each applied change can be undone. Prices never go up, never drop below half, and never go below your cost plus Etsy's fees. Listings with variations need their price changed in Etsy itself.

### Staying awake

`vercel.json` runs `/api/keepalive` once a day (Vercel Cron). It reads the database so the free Supabase project doesn't pause after a quiet week, and uses the Etsy connection so it doesn't lapse after 90 days. Set `CRON_SECRET` in Vercel to make the route answer only Vercel's own calls.

## Google Sheet (inventory and sales)

**Settings → Google Sheet** gives two formulas. Paste them into cell A1 of an **Inventory** tab and a **Sales** tab in any Google Sheet. Google refreshes them about once an hour.

- **Inventory:** every Etsy listing (active, draft, sold out, expired), including ones made before this tool. Shows price, stock, units sold, revenue, cost and favorites.
- **Sales:** one row per item sold, with estimated Etsy fees, your cost, estimated postage and estimated profit. Canceled and fully refunded orders count as zero.
- **What it leaves out:** buyers' names and addresses are never included.

Notes:
- **Cost per item** (default $1.50) and **average postage per order** (default $6.50) are set in Settings. Postage comes off once per order. Shipping that buyers paid counts as income.
- **Fees** are estimated with Etsy's standard US rates: 6.5% transaction fee, 3% + $0.25 payment processing, and the $0.20 renewal when an item sells. Offsite ads, currency conversion and other extras aren't included, so check exact fees in Etsy's Payment account.
- **The feed links contain a secret.** Anyone with one can read the sheet's data. **Shared one by mistake?** in Settings makes new links, and the old ones stop working.
- **Sales need an extra permission.** The feed needs Etsy's `transactions_r` permission. Connections made before it existed show a **Reconnect Etsy** prompt in Settings.
- **Database:** run `supabase/migrations/0007_sheet_feed.sql`.

## Connecting Supabase

1. Create a free project at supabase.com.
2. In the SQL editor, run each file in `supabase/migrations/` in order.
3. Add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY`. The catalog and checkout holds switch over automatically.

## Layout

- `app/page.tsx`: shop floor (home)
- `app/[format]/page.tsx`: aisle pages `/vhs`, `/cassette` and `/cd`
- `app/item/[slug]/page.tsx`: deep-linkable item inspector
- `components/rack/`: `VhsShelf`, `CassetteSpinner`, `CdBin`, `RackBrowser` (filters and modal)
- `components/inspector/`: `FlipCase` (CSS 3D case), `ZoomViewer`, `Inspector`
- `components/cart/`: cart state (localStorage) and drawer
- `lib/catalog.ts`: data access (Supabase, or the seed fallback)
