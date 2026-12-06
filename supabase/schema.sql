-- Run once in the Supabase SQL Editor. Annict metadata and hand-edited settings
-- are deliberately stored separately; syncs only upsert the works table.
create table if not exists public.works (
  annict_id bigint primary key,
  title text not null,
  title_en text,
  image_url text,
  media text,
  media_text text,
  season_name text,
  episodes_count integer,
  official_site_url text,
  wikipedia_url text,
  annict_status text,
  synced_at timestamptz not null default now()
);

alter table public.works add column if not exists image_url text;

create table if not exists public.manual_settings (
  annict_id bigint primary key references public.works(annict_id) on delete cascade,
  visible boolean not null default true,
  exclude_sequel boolean not null default false,
  tags text[] not null default '{}',
  updated_at timestamptz not null default now()
);

create table if not exists public.questions (
  id text primary key,
  label text not null,
  tag text not null,
  position smallint not null unique check (position between 1 and 10),
  enabled boolean not null default true,
  updated_at timestamptz not null default now()
);

-- OAuth credentials are server-only. Never grant anon/authenticated access.
create table if not exists public.app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.works enable row level security;
alter table public.manual_settings enable row level security;
alter table public.questions enable row level security;
alter table public.app_settings enable row level security;
revoke all on public.works, public.manual_settings, public.questions, public.app_settings from anon, authenticated;

insert into public.questions (id,label,tag,position) values
('sf','SF・近未来の世界観が見たい','sf',1),
('action','アクションや熱い戦闘が見たい','action',2),
('bond','仲間との絆や成長が見たい','bond',3),
('romance','恋愛要素が見たい','romance',4),
('comedy','笑える作品が見たい','comedy',5),
('mystery','謎解き・ミステリーが見たい','mystery',6),
('fantasy','ファンタジーが見たい','fantasy',7),
('sports','スポーツやチームの物語が見たい','sports',8),
('classic','2000年代以前の作品も見たい','classic',9),
('short','1クール程度で見終えたい','short',10)
on conflict (id) do nothing;

-- Initial admin signs in through Supabase Auth. Create that user manually in
-- Supabase Dashboard; app_settings is only accessible through server service role.
