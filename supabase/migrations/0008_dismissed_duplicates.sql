-- Listing pairs the seller marked "not duplicates" on the dashboard ("123-456", lower id first).
alter table shop_settings add column if not exists dismissed_duplicates text[] not null default '{}';
