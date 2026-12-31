-- First-time onboarding: completion flag + role-specific answers
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS onboarding_completed boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS preferences jsonb NOT NULL DEFAULT '{}'::jsonb;

-- Accounts that already exist should not be pushed into onboarding
UPDATE public.profiles SET onboarding_completed = true WHERE created_at < now();
