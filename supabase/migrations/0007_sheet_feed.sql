-- Google Sheets feed: the secret in the feed links (IMPORTDATA can't sign in).
alter table shop_settings add column if not exists sheet_token text;

-- Which Etsy permissions the stored connection was granted, so Settings can ask
-- the seller to reconnect when a newer feature needs more.
alter table etsy_connection add column if not exists scopes text[] not null default '{}';
