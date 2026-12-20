-- Suggested updates for slow-selling Etsy listings, waiting for the seller's OK.
-- One row per listing: a new suggestion replaces the old one.
create table if not exists listing_suggestions (
  listing_id bigint primary key,
  status text not null default 'pending' check (status in ('pending', 'applied', 'dismissed', 'undone')),
  -- The listing when the suggestion was made, then (once applied) just before the change, for undo.
  before jsonb not null,
  suggestion jsonb not null,
  -- Which fields were changed on Etsy: ["title", "tags", "price", "autoRenew"].
  applied_fields text[] not null default '{}',
  created_at timestamptz not null default now(),
  applied_at timestamptz
);

alter table listing_suggestions enable row level security;
revoke all on listing_suggestions from anon, authenticated;
grant select, insert, update, delete on listing_suggestions to service_role;
