-- Phase 4: Claude autofill and Etsy drafts.

-- Etsy's own copy of each listing (Etsy's title and tag rules differ from the shop's).
alter table items add column if not exists etsy_title text;
alter table items add column if not exists etsy_description text;
alter table items add column if not exists etsy_tags text[] not null default '{}';
alter table items add column if not exists etsy_sent_at timestamptz;

-- The seller's listing rules (pricing, writing style, Etsy defaults). One row.
create table if not exists shop_settings (
  id         int primary key default 1 check (id = 1),
  rules      jsonb not null default '{}',
  updated_at timestamptz not null default now()
);

-- The Etsy shop this site is connected to, and its OAuth tokens. One row.
-- Server only: no policies, so only the service role can read it.
create table if not exists etsy_connection (
  id            int primary key default 1 check (id = 1),
  user_id       bigint not null,
  shop_id       bigint not null,
  shop_name     text,
  access_token  text not null,
  refresh_token text not null,
  expires_at    timestamptz not null,
  updated_at    timestamptz not null default now()
);

alter table shop_settings enable row level security;
alter table etsy_connection enable row level security;

grant select, insert, update, delete on shop_settings, etsy_connection to service_role;
