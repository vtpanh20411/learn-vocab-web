begin;

-- Languages (add Korean etc. later by inserting a row)
create table public.languages (
  code text primary key,
  name text not null,
  native_name text,
  tts_lang text not null,
  dictionary_url text,              -- {term} is replaced by the app
  has_stroke_order boolean not null default false,
  enabled boolean not null default true,
  sort_order int not null default 0
);

-- Decks = learning modules (HSK 1, Oxford 3000, ...)
create table public.decks (
  id uuid primary key default gen_random_uuid(),
  language_code text not null references public.languages(code),
  slug text not null unique,
  name text not null,
  description text,
  standard text,
  level_code text,
  level_rank int not null default 0,
  sort_order int not null default 0,
  owner_id uuid references auth.users(id) on delete cascade,   -- null = built-in deck
  created_at timestamptz not null default now()
);

-- Words (shared, one entry per language + term + pronunciation)
create table public.items (
  id uuid primary key default gen_random_uuid(),
  language_code text not null references public.languages(code),
  term text not null,
  pronunciation text,
  meaning text not null,
  meaning_lang text not null default 'vi',
  example text,
  audio_url text,
  meta jsonb not null default '{}'::jsonb
);
create unique index items_unique on public.items (language_code, term, coalesce(pronunciation, ''));
create index items_language_idx on public.items (language_code);

-- Which words belong to which deck (a word can be in several decks)
create table public.deck_items (
  deck_id uuid not null references public.decks(id) on delete cascade,
  item_id uuid not null references public.items(id) on delete cascade,
  position int not null default 0,
  level text,                       -- per-word level, e.g. CEFR A1..B2 for Oxford 3000
  primary key (deck_id, item_id)
);
create index deck_items_item_idx on public.deck_items (item_id);

-- Each user's progress per word
create table public.cards (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  item_id uuid not null references public.items(id) on delete cascade,
  box int not null default -1 check (box between -1 and 7),
  reps int not null default 0 check (reps >= 0),
  lapses int not null default 0 check (lapses >= 0),
  due_date date not null,           -- always sent by the app (local date)
  last_reviewed date,
  introduced_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, item_id)
);
create index cards_user_due_idx on public.cards (user_id, due_date);

-- Append-only history of answers
create table public.review_logs (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  item_id uuid not null references public.items(id) on delete cascade,
  rating text not null check (rating in ('forget','hard','easy')),
  direction text not null check (direction in ('meaning_to_term','term_to_meaning')),
  box_before int not null,
  box_after int not null,
  reviewed_at timestamptz not null default now()
);
create index review_logs_user_idx on public.review_logs (user_id, reviewed_at desc);

-- Per-user settings and chosen language
create table public.user_settings (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  new_per_day int not null default 5 check (new_per_day between 0 and 50),
  forward_ratio numeric not null default 0.7 check (forward_ratio between 0 and 1),
  active_language text not null default 'zh' references public.languages(code)
);

-- Decks each user has started
create table public.user_decks (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  deck_id uuid not null references public.decks(id) on delete cascade,
  started_at timestamptz not null default now(),
  primary key (user_id, deck_id)
);

-- Row Level Security
alter table public.languages enable row level security;
alter table public.decks enable row level security;
alter table public.items enable row level security;
alter table public.deck_items enable row level security;
alter table public.cards enable row level security;
alter table public.review_logs enable row level security;
alter table public.user_settings enable row level security;
alter table public.user_decks enable row level security;

create policy languages_read on public.languages for select to authenticated
  using (enabled);

create policy decks_read on public.decks for select to authenticated
  using (owner_id is null or owner_id = (select auth.uid()));
create policy decks_write on public.decks for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

create policy items_read on public.items for select to authenticated
  using (true);                     -- no client write policy: import via SQL Editor or a script

create policy deck_items_read on public.deck_items for select to authenticated
  using (exists (select 1 from public.decks d where d.id = deck_id
    and (d.owner_id is null or d.owner_id = (select auth.uid()))));
create policy deck_items_write on public.deck_items for all to authenticated
  using (exists (select 1 from public.decks d where d.id = deck_id and d.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.decks d where d.id = deck_id and d.owner_id = (select auth.uid())));

create policy cards_own on public.cards for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy logs_read on public.review_logs for select to authenticated
  using (user_id = (select auth.uid()));
create policy logs_insert on public.review_logs for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy settings_own on public.user_settings for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy user_decks_own on public.user_decks for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Table permissions (RLS only filters rows after these pass)
grant select on public.languages, public.items to authenticated;
grant select, insert, update, delete on
  public.decks, public.deck_items, public.cards, public.user_settings, public.user_decks
  to authenticated;
grant select, insert on public.review_logs to authenticated;

-- Seed data
insert into public.languages (code, name, native_name, tts_lang, dictionary_url, has_stroke_order, enabled, sort_order) values
 ('zh','Chinese','中文','zh-CN','https://hanzii.net/search/word/{term}?hl=vi',true,true,1),
 ('en','English','English','en-US','https://dictionary.cambridge.org/dictionary/english/{term}',false,true,2);

insert into public.decks (language_code, slug, name, standard, level_code, level_rank, sort_order) values
 ('zh','hsk-1','HSK 1','HSK 2.0','HSK 1',1,1),
 ('en','oxford-3000','Oxford 3000','Oxford 3000','A1-B2',0,1);

commit;

notify pgrst, 'reload schema';