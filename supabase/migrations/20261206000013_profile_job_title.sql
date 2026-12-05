-- ============================================================================
-- Tickit — 0013 Profile identity
--
-- A person's workspace permission is intentionally kept in memberships.role.
-- This optional field is the person's self-managed professional title shown in
-- their profile (for example, "Product designer").
-- ============================================================================

alter table public.profiles
  add column if not exists job_title text
  check (job_title is null or char_length(trim(job_title)) <= 80);

comment on column public.profiles.job_title is
  'Optional self-managed profile title. This is not a workspace permission role.';
