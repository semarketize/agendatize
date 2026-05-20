
-- 1) Strip internal IDs from configuracoes_horario_json in sync_loja_publica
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
BEGIN
  SELECT jsonb_build_object(
    'id', p.id,
    'nome_negocio', p.nome_negocio,
    'descricao_negocio', p.descricao_negocio,
    'logo_url', p.logo_url,
    'banner_url', p.banner_url,
    'email', p.email,
    'telefone', p.telefone,
    'endereco', p.endereco,
    'whatsapp', p.whatsapp,
    'instagram', p.instagram,
    'facebook', p.facebook,
    'cor_primaria', p.cor_primaria,
    'cor_secundaria', p.cor_secundaria,
    'cor_fundo', p.cor_fundo,
    'politica_cancelamento', p.politica_cancelamento,
    'politica_privacidade', p.politica_privacidade,
    'termos_uso', p.termos_uso,
    'full_name', p.full_name
  ) INTO v_profile FROM profiles p WHERE p.id = p_prestador_id;

  IF v_profile IS NULL THEN RETURN; END IF;

  IF EXISTS (SELECT 1 FROM profiles WHERE id = p_prestador_id AND bloqueado = true) THEN
    UPDATE loja_publica SET ativa = false, updated_at = now() WHERE prestador_id = p_prestador_id;
    RETURN;
  END IF;

  SELECT COALESCE(jsonb_agg(to_jsonb(s.*)), '[]'::jsonb) INTO v_servicos
  FROM servicos s WHERE s.prestador_id = p_prestador_id AND s.ativo = true;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', pr.id,
    'nome', pr.nome,
    'descricao', pr.descricao,
    'foto_perfil_url', pr.foto_perfil_url,
    'cor', pr.cor,
    'servicos_ids', pr.servicos_ids,
    'ativo', pr.ativo
  )), '[]'::jsonb) INTO v_profissionais
  FROM profissionais pr WHERE pr.owner_id = p_prestador_id AND pr.ativo = true;

  -- Strip internal IDs (id, prestador_id, profissional_id, created_at) from public schedule snapshot
  SELECT COALESCE(json_agg(json_build_object(
    'dia_semana', ch.dia_semana,
    'horario_inicio', ch.horario_inicio,
    'horario_fim', ch.horario_fim,
    'intervalo_inicio', ch.intervalo_inicio,
    'intervalo_fim', ch.intervalo_fim,
    'tempo_buffer', ch.tempo_buffer,
    'ativo', ch.ativo
  ))::text, '[]') INTO v_horarios
  FROM configuracao_horario ch WHERE ch.prestador_id = p_prestador_id;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', bh.id,
    'prestador_id', bh.prestador_id,
    'profissional_id', bh.profissional_id,
    'data_inicio', bh.data_inicio,
    'data_fim', bh.data_fim,
    'tipo', bh.tipo,
    'ativo', bh.ativo
  )), '[]'::jsonb) INTO v_bloqueios
  FROM bloqueio_horario bh WHERE bh.prestador_id = p_prestador_id AND bh.ativo = true;

  INSERT INTO loja_publica (prestador_id, prestador_info, servicos, profissionais, configuracoes_horario_json, bloqueios_horario, agendamentos, ativa, updated_at)
  VALUES (p_prestador_id, v_profile, v_servicos, v_profissionais, v_horarios, v_bloqueios, '[]'::jsonb, true, now())
  ON CONFLICT (prestador_id) DO UPDATE SET
    prestador_info = EXCLUDED.prestador_info,
    servicos = EXCLUDED.servicos,
    profissionais = EXCLUDED.profissionais,
    configuracoes_horario_json = EXCLUDED.configuracoes_horario_json,
    bloqueios_horario = EXCLUDED.bloqueios_horario,
    agendamentos = '[]'::jsonb,
    ativa = EXCLUDED.ativa,
    updated_at = now();
END;
$function$;

-- Re-sync existing snapshots so leaked IDs are scrubbed immediately
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT prestador_id FROM loja_publica LOOP
    PERFORM public.sync_loja_publica(r.prestador_id);
  END LOOP;
END $$;

-- 2) Add UPDATE/DELETE policies for whatsapp-media bucket owners
CREATE POLICY "Users can update own whatsapp media"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'whatsapp-media' AND (auth.uid())::text = (storage.foldername(name))[1])
WITH CHECK (bucket_id = 'whatsapp-media' AND (auth.uid())::text = (storage.foldername(name))[1]);

CREATE POLICY "Users can delete own whatsapp media"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'whatsapp-media' AND (auth.uid())::text = (storage.foldername(name))[1]);
