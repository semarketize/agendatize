
-- Client profiles for birthday, loyalty, etc.
CREATE TABLE public.client_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  client_phone text NOT NULL,
  birthday date,
  loyalty_visits integer NOT NULL DEFAULT 0,
  loyalty_threshold integer NOT NULL DEFAULT 10,
  loyalty_reward_claimed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id, client_phone)
);

ALTER TABLE public.client_profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own client profiles"
ON public.client_profiles FOR ALL
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

CREATE TRIGGER update_client_profiles_updated_at
BEFORE UPDATE ON public.client_profiles
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Saved segments / smart lists
CREATE TABLE public.client_segments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  name text NOT NULL,
  filters jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.client_segments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own segments"
ON public.client_segments FOR ALL
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

CREATE TRIGGER update_client_segments_updated_at
BEFORE UPDATE ON public.client_segments
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
