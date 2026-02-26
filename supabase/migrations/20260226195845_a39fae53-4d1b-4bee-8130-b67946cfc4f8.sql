
-- Add UNIQUE constraint on loja_publica.prestador_id if not exists
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'loja_publica_prestador_id_key'
  ) THEN
    ALTER TABLE public.loja_publica ADD CONSTRAINT loja_publica_prestador_id_key UNIQUE (prestador_id);
  END IF;
END $$;

-- Create the sync function
CREATE OR REPLACE FUNCTION public.sync_loja_publica(p_prestador_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_profile jsonb;
  v_servicos jsonb;
  v_profissionais jsonb;
  v_horarios text;
  v_bloqueios jsonb;
  v_agendamentos jsonb;
BEGIN
  SELECT to_jsonb(p.*) INTO v_profile FROM profiles p WHERE p.id = p_prestador_id;
  IF v_profile IS NULL THEN RETURN; END IF;

  SELECT COALESCE(jsonb_agg(to_jsonb(s.*)), '[]'::jsonb) INTO v_servicos
  FROM servicos s WHERE s.prestador_id = p_prestador_id AND s.ativo = true;

  SELECT COALESCE(jsonb_agg(to_jsonb(pr.*)), '[]'::jsonb) INTO v_profissionais
  FROM profissionais pr WHERE pr.owner_id = p_prestador_id AND pr.ativo = true;

  SELECT COALESCE(json_agg(to_json(ch.*))::text, '[]') INTO v_horarios
  FROM configuracao_horario ch WHERE ch.prestador_id = p_prestador_id;

  SELECT COALESCE(jsonb_agg(to_jsonb(bh.*)), '[]'::jsonb) INTO v_bloqueios
  FROM bloqueio_horario bh WHERE bh.prestador_id = p_prestador_id AND bh.ativo = true;

  SELECT COALESCE(jsonb_agg(to_jsonb(a.*)), '[]'::jsonb) INTO v_agendamentos
  FROM agendamentos a WHERE a.prestador_id = p_prestador_id AND a.data_hora >= now();

  INSERT INTO loja_publica (prestador_id, prestador_info, servicos, profissionais, configuracoes_horario_json, bloqueios_horario, agendamentos, ativa, updated_at)
  VALUES (p_prestador_id, v_profile, v_servicos, v_profissionais, v_horarios, v_bloqueios, v_agendamentos, true, now())
  ON CONFLICT (prestador_id) DO UPDATE SET
    prestador_info = EXCLUDED.prestador_info,
    servicos = EXCLUDED.servicos,
    profissionais = EXCLUDED.profissionais,
    configuracoes_horario_json = EXCLUDED.configuracoes_horario_json,
    bloqueios_horario = EXCLUDED.bloqueios_horario,
    agendamentos = EXCLUDED.agendamentos,
    updated_at = now();
END;
$function$;

-- Generic trigger function for tables with prestador_id
CREATE OR REPLACE FUNCTION public.trg_sync_loja_prestador()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  PERFORM sync_loja_publica(COALESCE(NEW.prestador_id, OLD.prestador_id));
  RETURN COALESCE(NEW, OLD);
END;
$function$;

-- Trigger function for profissionais (uses owner_id)
CREATE OR REPLACE FUNCTION public.trg_sync_loja_profissionais()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  PERFORM sync_loja_publica(COALESCE(NEW.owner_id, OLD.owner_id));
  RETURN COALESCE(NEW, OLD);
END;
$function$;

-- Trigger function for profiles (uses id)
CREATE OR REPLACE FUNCTION public.trg_sync_loja_profiles()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  PERFORM sync_loja_publica(COALESCE(NEW.id, OLD.id));
  RETURN COALESCE(NEW, OLD);
END;
$function$;

-- Create triggers
CREATE TRIGGER trg_sync_loja_servicos
AFTER INSERT OR UPDATE OR DELETE ON public.servicos
FOR EACH ROW EXECUTE FUNCTION public.trg_sync_loja_prestador();

CREATE TRIGGER trg_sync_loja_horarios
AFTER INSERT OR UPDATE OR DELETE ON public.configuracao_horario
FOR EACH ROW EXECUTE FUNCTION public.trg_sync_loja_prestador();

CREATE TRIGGER trg_sync_loja_bloqueios
AFTER INSERT OR UPDATE OR DELETE ON public.bloqueio_horario
FOR EACH ROW EXECUTE FUNCTION public.trg_sync_loja_prestador();

CREATE TRIGGER trg_sync_loja_profissionais
AFTER INSERT OR UPDATE OR DELETE ON public.profissionais
FOR EACH ROW EXECUTE FUNCTION public.trg_sync_loja_profissionais();

CREATE TRIGGER trg_sync_loja_profiles
AFTER INSERT OR UPDATE OR DELETE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.trg_sync_loja_profiles();
