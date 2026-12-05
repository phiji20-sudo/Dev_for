-- Persistent state and media storage for the Flask/Vercel app.
-- Run this once in Supabase Dashboard > SQL Editor.

create table if not exists public.site_state (
  id text primary key check (id = 'main'),
  state jsonb not null default '{
    "galleryState": {"0": [], "1": [], "2": []},
    "galleryVideos": {"0": [], "1": [], "2": []},
    "heroImage": null,
    "musicTracks": [],
    "notes": [],
    "flowerImages": [],
    "flowerLink": null
  }'::jsonb,
  updated_at timestamptz not null default now()
);

insert into public.site_state (id)
values ('main')
on conflict (id) do nothing;

alter table public.site_state enable row level security;
revoke all on public.site_state from anon, authenticated;
grant all on public.site_state to service_role;

insert into storage.buckets (id, name, public)
values ('site-assets', 'site-assets', true)
on conflict (id) do update set public = excluded.public;
