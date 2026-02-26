
ALTER TABLE public.profiles ADD COLUMN bloqueado boolean NOT NULL DEFAULT false;
ALTER TABLE public.profiles ADD COLUMN bloqueado_em timestamp with time zone;
ALTER TABLE public.profiles ADD COLUMN motivo_bloqueio text;
