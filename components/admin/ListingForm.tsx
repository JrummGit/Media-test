"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { createClient } from "@supabase/supabase-js";
import { autofillListing, createImageUpload, deleteListing, findOnEtsy, saveListing, sendToEtsy, type SimilarListing } from "@/app/admin/actions";
import { FlipCase } from "@/components/inspector/FlipCase";
import type { AdminItem } from "@/lib/admin-data";
import type { AutofillResult } from "@/lib/autofill-shape";
import { ETSY_TAGS_MAX, ETSY_TITLE_MAX, cleanEtsyTags, isEtsyVintage } from "@/lib/etsy";
import { parsePrice, type ListingInput } from "@/lib/listing";
import { CONDITIONS, FORMATS, FORMAT_LABEL, type Condition, type Format, type ImageRole, type Item } from "@/lib/types";
import { preparePhoto } from "./photo";

type Slot = { path?: string; src?: string; width?: number; height?: number; state: "empty" | "uploading" | "done" | "error"; message?: string };
const ROLES: { role: ImageRole; label: string; hint: string }[] = [
  { role: "front", label: "Front", hint: "Straight on, filling the frame" },
  { role: "back", label: "Back", hint: "Show the full back cover" },
  { role: "spine", label: "Spine", hint: "Optional. Mostly for VHS" },
  { role: "disc", label: "Tape", hint: "Optional. The tape or disc itself" },
];

/** The media slot reads "Disc" for CDs and "Tape" otherwise. */
const slotLabel = (role: ImageRole, label: string, format: Format) => (role === "disc" && format === "cd" ? "Disc" : label);

const field = "w-full rounded-md border border-night-3 bg-night-2 px-3 py-2 text-cream focus:border-teal focus:outline-none";
const label = "mb-1 block text-xs uppercase tracking-wider text-cream-dim";

const publicUrl = (path: string) =>
  /^(\/|https?:)/.test(path) ? path : `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/item-images/${path}`;

interface Props {
  item?: AdminItem;
  /** Shown when the page knows these aren't set up, so the buttons can explain. */
  autofillReady: boolean;
  etsyReady: boolean;
  /** Etsy-only mode: no public shop, so no shop-only fields, buttons or preview. */
  etsyOnly: boolean;
}

export function ListingForm({ item, autofillReady, etsyReady, etsyOnly }: Props) {
  const router = useRouter();
  const [saving, startSave] = useTransition();
  const [format, setFormat] = useState<Format>(item?.format ?? "vhs");
  const [title, setTitle] = useState(item?.title ?? "");
  const [creator, setCreator] = useState(item?.creator ?? "");
  const [year, setYear] = useState(item ? String(item.releaseYear) : "");
  const [genres, setGenres] = useState(item?.genres.join(", ") ?? "");
  const [tags, setTags] = useState(item?.tags.join(", ") ?? "");
  const [condition, setCondition] = useState<Condition>(item?.condition ?? "Very Good");
  const [sealed, setSealed] = useState(item?.sealed ?? false);
  const [notes, setNotes] = useState(item?.notes ?? "");
  const [price, setPrice] = useState(item ? (item.priceCents / 100).toFixed(2) : "");
  const [featured, setFeatured] = useState(item?.featured ?? false);
  const [colors, setColors] = useState({ accent: item?.accent ?? "#ff3d81", ground: item?.ground ?? "#1c1530" });
  const [slots, setSlots] = useState<Record<ImageRole, Slot>>(() => {
    const init = Object.fromEntries(ROLES.map(({ role }) => [role, { state: "empty" } as Slot])) as Record<ImageRole, Slot>;
    for (const img of item?.images ?? []) init[img.role] = { path: img.path, src: img.src, width: img.width, height: img.height, state: "done" };
    return init;
  });
  const [etsyTitle, setEtsyTitle] = useState(item?.etsyTitle ?? "");
  const [etsyDescription, setEtsyDescription] = useState(item?.etsyDescription ?? "");
  const [etsyTags, setEtsyTags] = useState(item?.etsyTags.join(", ") ?? "");
  const [filling, startFill] = useTransition();
  const [fill, setFill] = useState<{ error?: string; result?: AutofillResult } | null>(null);
  const [checking, startCheck] = useTransition();
  const [similar, setSimilar] = useState<{ title: string; matches: SimilarListing[] } | null>(null);
  // Set once "Save + send to Etsy" saves a new listing, so later saves update it.
  const [savedId, setSavedId] = useState(item?.id);
  const [etsy, setEtsy] = useState<{ error?: string; url?: string; warning?: string } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function onPhoto(role: ImageRole, file: File | undefined) {
    if (!file) return;
    setSlots((s) => ({ ...s, [role]: { state: "uploading" } }));
    try {
      const photo = await preparePhoto(file);
      setSlots((s) => ({ ...s, [role]: { state: "uploading", src: photo.localUrl } }));
      if (role === "front") setColors(photo.colors);
      const { path, token } = await createImageUpload();
      const storage = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!).storage;
      const { error } = await storage.from("item-images").uploadToSignedUrl(path, token, photo.blob, { contentType: "image/jpeg" });
      if (error) throw error;
      setSlots((s) => ({ ...s, [role]: { state: "done", path, src: photo.localUrl, width: photo.width, height: photo.height } }));
    } catch {
      setSlots((s) => ({ ...s, [role]: { state: "error", message: "Upload failed. Tap to try again." } }));
    }
  }

  const uploading = Object.values(slots).some((s) => s.state === "uploading");
  const uploadedImages = () =>
    ROLES.flatMap(({ role }) => {
      const s = slots[role];
      return s.state === "done" && s.path ? [{ role, path: s.path, width: s.width ?? 1, height: s.height ?? 1 }] : [];
    });

  /** Reads the photos with Claude and fills in the form. Condition, sealed and notes stay as typed. */
  function runAutofill() {
    setFill(null);
    startFill(async () => {
      const res = await autofillListing({ images: uploadedImages(), format, condition, sealed, notes });
      if (!res.ok) {
        setFill({ error: res.error });
        return;
      }
      const r = res.result;
      setFormat(r.format);
      if (r.title) setTitle(r.title);
      if (r.creator) setCreator(r.creator);
      if (r.releaseYear) setYear(String(r.releaseYear));
      if (r.genres.length) setGenres(r.genres.join(", "));
      if (r.tags.length) setTags(r.tags.join(", "));
      if (r.priceCents) setPrice((r.priceCents / 100).toFixed(2));
      setEtsyTitle(r.etsyTitle);
      setEtsyDescription(r.etsyDescription);
      setEtsyTags(r.etsyTags.join(", "));
      setErrors({});
      setFill({ result: r });
      if (etsyReady && r.title) checkEtsy(r.title, r.format);
    });
  }

  /** Looks for the same item already in the Etsy shop, under any title. */
  function checkEtsy(forTitle = title, forFormat: Format = format) {
    if (!forTitle.trim()) return;
    startCheck(async () => setSimilar({ title: forTitle, matches: await findOnEtsy(forTitle, forFormat) }));
  }

  const STATE_LABEL: Record<string, string> = { active: "Active", draft: "Draft", sold_out: "Sold out", expired: "Expired", inactive: "Inactive" };
  const similarBox = similar && (
    similar.matches.length > 0 ? (
      <div className="rounded-md border border-mustard/50 bg-mustard/10 p-3 text-sm">
        <p className="font-semibold text-mustard">You may already have this on Etsy:</p>
        <ul className="mt-1 space-y-1">
          {similar.matches.map((m) => (
            <li key={m.editUrl}>
              <a href={m.editUrl} target="_blank" rel="noreferrer" className="underline">{m.title}</a>{" "}
              <span className="text-cream-dim">
                · {STATE_LABEL[m.state] ?? m.state}
                {m.state === "active" || m.state === "draft" ? `, ${m.quantity} in stock` : ""} · ${m.price.toFixed(2)}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-1 text-xs text-cream-dim">
          If it&apos;s the same edition, add 1 to that listing&apos;s quantity in Etsy instead of making a new one. Sold-out
          matches show what you got for it last time.
        </p>
      </div>
    ) : (
      <p className="text-xs text-cream-dim">✓ Nothing like “{similar.title}” in your Etsy shop.</p>
    )
  );

  const etsyId = item?.etsyListingId && /^\d+$/.test(item.etsyListingId) ? item.etsyListingId : null;

  function formInput(status: "draft" | "active"): Partial<ListingInput> {
    const input: Partial<ListingInput> = {
      id: savedId,
      format,
      title,
      creator,
      releaseYear: Number(year),
      genres: genres.split(","),
      tags: tags.split(","),
      condition,
      sealed,
      notes,
      priceCents: parsePrice(price),
      status,
      featured,
      accent: colors.accent,
      ground: colors.ground,
      images: uploadedImages(),
      etsyTitle,
      etsyDescription,
      etsyTags: etsyTags.split(","),
    };
    return input;
  }

  function save(status: "draft" | "active") {
    const input = formInput(status);
    startSave(async () => {
      const res = await saveListing(input);
      if (!res.ok) {
        setErrors(res.errors);
        return;
      }
      router.push(`/admin/listings?saved=${encodeURIComponent(res.slug)}`);
      router.refresh();
    });
  }

  /** Saves the listing (keeping its shop status), then creates an Etsy draft from it. */
  function saveAndSendToEtsy() {
    const input = formInput(!etsyOnly && item?.status === "active" ? "active" : "draft");
    const errs: Record<string, string> = {};
    if (!etsyTitle.trim()) errs.etsyTitle = "Add an Etsy title.";
    if (!etsyDescription.trim()) errs.etsyDescription = "Add an Etsy description.";
    if (Number(year) && !isEtsyVintage(Number(year))) errs.releaseYear = "Etsy only allows vintage items: 20 years or older.";
    if (Object.keys(errs).length) {
      setErrors(errs);
      return;
    }
    setEtsy(null);
    startSave(async () => {
      const saved = await saveListing(input);
      if (!saved.ok) {
        setErrors(saved.errors);
        return;
      }
      setErrors({});
      setSavedId(saved.id);
      const res = await sendToEtsy(saved.id);
      setEtsy(res.ok ? { url: res.url, warning: res.warning } : { error: res.error });
      router.refresh();
    });
  }

  // Live 3D preview built from the form as it stands.
  const preview: Item = useMemo(
    () => ({
      id: "preview",
      slug: "preview",
      title: title || "Untitled",
      creator: creator || "Artist / studio",
      format,
      releaseYear: Number(year) || 1990,
      genres: genres.split(",").map((g) => g.trim()).filter(Boolean),
      tags: [],
      condition,
      sealed,
      notes,
      priceCents: parsePrice(price) || 0,
      status: "active",
      featured,
      createdAt: "",
      accent: colors.accent,
      ground: colors.ground,
      images: ROLES.flatMap(({ role }) => {
        const s = slots[role];
        return s.src ? [{ role, src: s.path ? (s.src.startsWith("blob:") ? s.src : publicUrl(s.path)) : s.src, width: s.width ?? 1, height: s.height ?? 1 }] : [];
      }),
    }),
    [title, creator, format, year, genres, condition, sealed, notes, price, featured, colors, slots],
  );

  const err = (k: string) => errors[k] && <p className="mt-1 text-xs text-tape">{errors[k]}</p>;

  // Once an item is on Etsy, Etsy holds the listing: this form is done with it.
  const sentUrl = etsy?.url ?? (etsyId ? `https://www.etsy.com/your/shops/me/listing-editor/edit/${etsyId}` : null);
  const locked = etsyOnly && Boolean(sentUrl);

  return (
    <div className={etsyOnly ? "max-w-2xl" : "grid gap-8 lg:grid-cols-[1fr_minmax(0,22rem)]"}>
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          save(etsyOnly ? "draft" : "active");
        }}
      >
        {locked && (
          <div className="space-y-3 rounded-md border border-teal/50 bg-teal/10 p-4">
            <p className="font-display text-lg">✓ {item ? "This one is on Etsy" : "Sent to Etsy as a draft"}</p>
            <p className="text-sm text-cream-dim">
              It&apos;s done here. Review and publish it on Etsy, and make any changes there. For your next item, start a fresh listing.
            </p>
            <div className="flex flex-wrap gap-2">
              {/* A full page load on purpose, so nothing from this item carries over. */}
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
              <a href="/admin/listings/new" className="rounded-md bg-pink px-4 py-2 font-display text-white hover:brightness-110">
                + Start the next listing
              </a>
              <a href={sentUrl!} target="_blank" rel="noreferrer" className="rounded-md border border-night-3 px-4 py-2 hover:border-teal">
                Open it in Etsy ↗
              </a>
            </div>
          </div>
        )}
        <fieldset disabled={locked} className={`min-w-0 space-y-5 ${locked ? "opacity-60" : ""}`}>
        <fieldset>
          <legend className={label}>Format</legend>
          <div className="flex gap-2">
            {FORMATS.map((f) => (
              <button type="button" key={f} onClick={() => setFormat(f)} aria-pressed={format === f} className={`flex-1 rounded-md border px-3 py-2 font-crt text-xl ${format === f ? "border-mustard bg-mustard/10 text-mustard" : "border-night-3 text-cream-dim"}`}>
                {FORMAT_LABEL[f].replace(/s$/, "")}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className={label}>Photos</legend>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {ROLES.map(({ role, label: base, hint }) => {
              const s = slots[role];
              const l = slotLabel(role, base, format);
              return (
                <label key={role} className="group relative flex aspect-[3/4] cursor-pointer flex-col items-center justify-center overflow-hidden rounded-md border-2 border-dashed border-night-3 bg-night-2 text-center hover:border-teal">
                  {s.src ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={s.src} alt={`${l} photo`} className="absolute inset-0 h-full w-full object-cover" />
                  ) : (
                    <span className="px-2 text-xs text-cream-dim">
                      <span className="block font-crt text-xl text-cream">+ {l.toUpperCase()}</span>
                      {hint}
                    </span>
                  )}
                  {s.state === "uploading" && <span className="absolute inset-x-0 bottom-0 bg-black/70 py-1 font-crt text-lg">UPLOADING…</span>}
                  {s.state === "error" && <span className="absolute inset-x-0 bottom-0 bg-tape py-1 text-xs">{s.message}</span>}
                  {s.state === "done" && <span className="absolute inset-x-0 bottom-0 bg-black/60 py-1 font-crt text-lg">{l.toUpperCase()} ✓ · REPLACE</span>}
                  <input type="file" accept="image/*" className="sr-only" onChange={(e) => onPhoto(role, e.target.files?.[0])} aria-label={`${l} photo`} />
                </label>
              );
            })}
          </div>
          {err("images")}
        </fieldset>

        <div className="rounded-md border border-teal/40 bg-teal/5 p-3">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={runAutofill}
              disabled={!autofillReady || filling || uploading || slots.front.state !== "done"}
              className="rounded-md bg-teal px-4 py-2 font-display text-night hover:brightness-110 disabled:opacity-50"
            >
              {filling ? "Reading the photos…" : "✨ Fill in from photos"}
            </button>
            <p className="flex-1 text-xs text-cream-dim">
              {!autofillReady
                ? "Autofill needs a Claude API key (ANTHROPIC_API_KEY)."
                : `Pick the condition and add your notes first. Claude fills in the rest, following your rules in Settings. Check everything before you ${etsyOnly ? "send it to Etsy" : "publish"}.`}
            </p>
          </div>
          {fill?.error && <p className="mt-2 text-sm text-tape">{fill.error}</p>}
          {fill?.result && (
            <div className="mt-3 space-y-2 text-sm">
              {fill.result.priceReasoning && <p><span className="text-cream-dim">Price:</span> {fill.result.priceReasoning}</p>}
              {fill.result.checkThese.length > 0 && (
                <div>
                  <p className="text-mustard">Double-check:</p>
                  <ul className="ml-5 list-disc text-cream-dim">
                    {fill.result.checkThese.map((c) => <li key={c}>{c}</li>)}
                  </ul>
                </div>
              )}
              {checking && <p className="text-xs text-cream-dim">Checking your Etsy shop for this title…</p>}
              {!checking && similarBox}
            </div>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className={label} htmlFor="title">Title</label>
            <input id="title" value={title} onChange={(e) => setTitle(e.target.value)} className={field} />
            {err("title")}
            {etsyReady && (
              <div className="mt-2 space-y-2">
                {!fill?.result && !checking && similarBox}
                <button
                  type="button"
                  onClick={() => checkEtsy()}
                  disabled={checking || !title.trim()}
                  className="text-xs text-teal underline disabled:opacity-50"
                >
                  {checking ? "Checking Etsy…" : "Check Etsy for this title"}
                </button>
              </div>
            )}
          </div>
          <div>
            <label className={label} htmlFor="creator">{format === "vhs" ? "Studio" : "Artist"}</label>
            <input id="creator" value={creator} onChange={(e) => setCreator(e.target.value)} className={field} />
            {err("creator")}
          </div>
          <div>
            <label className={label} htmlFor="year">Release year</label>
            <input id="year" inputMode="numeric" value={year} onChange={(e) => setYear(e.target.value)} className={field} />
            {err("releaseYear")}
          </div>
          {!etsyOnly && (
            <>
          <div>
            <label className={label} htmlFor="genres">Genres (comma separated)</label>
            <input id="genres" value={genres} onChange={(e) => setGenres(e.target.value)} placeholder={format === "vhs" ? "Horror, Comedy" : "Grunge, Alternative"} className={field} />
          </div>
          <div>
            <label className={label} htmlFor="tags">Tags</label>
            <input id="tags" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="cult, disney, sleepover" className={field} />
          </div>
            </>
          )}
          <div>
            <label className={label} htmlFor="condition">Condition</label>
            <select id="condition" value={condition} onChange={(e) => setCondition(e.target.value as Condition)} className={field}>
              {CONDITIONS.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className={label} htmlFor="price">Price (USD)</label>
            <input id="price" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="12.00" className={field} />
            {err("priceCents")}
          </div>
          <div className="sm:col-span-2">
            <label className={label} htmlFor="notes">Grader&apos;s notes</label>
            <textarea id="notes" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Case wear, how it plays, what's included" className={field} />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={sealed} onChange={(e) => setSealed(e.target.checked)} className="h-4 w-4 accent-pink" /> Factory sealed
          </label>
          {!etsyOnly && <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={featured} onChange={(e) => setFeatured(e.target.checked)} className="h-4 w-4 accent-pink" /> Staff pick (shown on the home page)
          </label>}
        </div>

        <details open={etsyOnly || Boolean(etsyTitle || etsyDescription)} className="rounded-md border border-night-3 p-3">
          <summary className="cursor-pointer font-display">Etsy listing</summary>
          <div className="mt-3 space-y-4">
            <div>
              <label className={label} htmlFor="etsyTitle">Etsy title ({etsyTitle.length}/{ETSY_TITLE_MAX})</label>
              <input id="etsyTitle" maxLength={ETSY_TITLE_MAX} value={etsyTitle} onChange={(e) => setEtsyTitle(e.target.value)} className={field} />
              {err("etsyTitle")}
            </div>
            <div>
              <label className={label} htmlFor="etsyDescription">Etsy description</label>
              <textarea id="etsyDescription" rows={8} value={etsyDescription} onChange={(e) => setEtsyDescription(e.target.value)} className={field} />
              {err("etsyDescription")}
            </div>
            <div>
              <label className={label} htmlFor="etsyTags">
                Etsy tags ({cleanEtsyTags(etsyTags).length}/{ETSY_TAGS_MAX}, up to 20 characters each)
              </label>
              <input id="etsyTags" value={etsyTags} onChange={(e) => setEtsyTags(e.target.value)} placeholder="vhs, 90s horror, cult classic" className={field} />
            </div>
            {etsyId || etsy?.url ? (
              <p className="text-sm">
                On Etsy as a draft.{" "}
                <a href={etsy?.url ?? `https://www.etsy.com/your/shops/me/listing-editor/edit/${etsyId}`} target="_blank" rel="noreferrer" className="text-teal underline">
                  Open it in Etsy to publish ↗
                </a>
                <span className="block text-xs text-cream-dim">Changes saved here don&apos;t update Etsy. Edit them there.</span>
              </p>
            ) : (
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={saveAndSendToEtsy}
                  disabled={!etsyReady || saving || uploading || filling}
                  className="rounded-md bg-[#f1641e] px-4 py-2 font-display text-white hover:brightness-110 disabled:opacity-50"
                >
                  {saving ? "Working…" : "Save + send to Etsy as a draft"}
                </button>
                <p className="flex-1 text-xs text-cream-dim">
                  {etsyReady ? "Creates a draft in your Etsy shop with these photos. You review and publish it on Etsy." : "Connect your Etsy shop in Settings first."}
                </p>
              </div>
            )}
            {etsy?.warning && <p className="text-sm text-mustard">{etsy.warning}</p>}
            {etsy?.error && <p className="rounded-md bg-tape/20 p-3 text-sm text-tape">{etsy.error}</p>}
          </div>
        </details>

        {errors.form && <p className="rounded-md bg-tape/20 p-3 text-sm text-tape">{errors.form}</p>}

        <div className="flex flex-wrap gap-2 border-t border-night-3 pt-4">
          {etsyOnly ? (
            <button type="submit" disabled={saving || uploading} className="rounded-md border border-night-3 px-5 py-2.5 hover:border-teal disabled:opacity-50">
              {saving ? "Saving…" : "Save for later"}
            </button>
          ) : (
            <>
              <button type="submit" disabled={saving || uploading} className="rounded-md bg-pink px-5 py-2.5 font-display text-white hover:brightness-110 disabled:opacity-50">
                {saving ? "Saving…" : item?.status === "active" ? "Save changes" : "Publish to shop"}
              </button>
              <button type="button" onClick={() => save("draft")} disabled={saving || uploading} className="rounded-md border border-night-3 px-5 py-2.5 hover:border-teal disabled:opacity-50">
                {item?.status === "active" ? "Unpublish (save as draft)" : "Save as draft"}
              </button>
            </>
          )}
          <Link href="/admin/listings" className="px-3 py-2.5 text-cream-dim hover:text-cream">Cancel</Link>
          {item && (
            <span className="ml-auto">
              {confirmDelete ? (
                <span className="flex gap-2">
                  <button type="button" onClick={() => startSave(() => deleteListing(item.id))} className="rounded-md bg-tape px-3 py-2.5 text-white">Delete for good</button>
                  <button type="button" onClick={() => setConfirmDelete(false)} className="rounded-md border border-night-3 px-3 py-2.5">Keep</button>
                </span>
              ) : (
                <button type="button" onClick={() => setConfirmDelete(true)} className="rounded-md px-3 py-2.5 text-tape hover:underline">Delete listing</button>
              )}
            </span>
          )}
        </div>
        </fieldset>
      </form>

      {!etsyOnly && <aside className="lg:sticky lg:top-24 lg:self-start">
        <p className={label}>Shop preview</p>
        <div className="rounded-lg border border-night-3 bg-night-2/50 p-4">
          {preview.images.some((i) => i.role === "front") ? (
            <FlipCase key={preview.images.map((i) => i.src).join()} item={preview} maxHeight={300} />
          ) : (
            <p className="py-16 text-center font-crt text-xl text-cream-dim">ADD A FRONT PHOTO TO SEE IT ON THE SHELF</p>
          )}
          <div className="mt-3 flex items-center gap-3 text-xs text-cream-dim">
            <span className="h-4 w-4 rounded-full border border-white/20" style={{ background: colors.ground }} /> Cover
            <span className="h-4 w-4 rounded-full border border-white/20" style={{ background: colors.accent }} /> Accent
            <span>(read from your front photo)</span>
          </div>
        </div>
      </aside>}
    </div>
  );
}
