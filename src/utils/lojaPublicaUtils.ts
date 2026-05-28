import { supabase } from "@/integrations/supabase/client";

export function generateSlug(name: string | null | undefined): string {
  if (!name) return "";
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export async function publishLojaPublica(userId: string) {
  const [profileRes, servicosRes, profRes, horariosRes, bloqueiosRes] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", userId).single(),
    supabase.from("servicos").select("*").eq("prestador_id", userId).eq("ativo", true),
    supabase.from("profissionais").select("*").eq("owner_id", userId).eq("ativo", true),
    supabase.from("configuracao_horario").select("*").eq("prestador_id", userId),
    supabase.from("bloqueio_horario").select("*").eq("prestador_id", userId).eq("ativo", true),
  ]);

  if (profileRes.error) throw profileRes.error;

  const nomeNegocio = (profileRes.data as any)?.nome_negocio || (profileRes.data as any)?.full_name || "";
  let slug = generateSlug(nomeNegocio) || `loja-${userId.slice(0, 8)}`;

  const { data: existing } = await supabase
    .from("loja_publica")
    .select("id, slug")
    .eq("prestador_id", userId)
    .maybeSingle();

  if (!existing) {
    const { data: conflict } = await supabase
      .from("loja_publica")
      .select("id")
      .eq("slug", slug)
      .maybeSingle();
    if (conflict) {
      let counter = 2;
      while (true) {
        const candidate = `${slug}-${counter}`;
        const { data: c2 } = await supabase.from("loja_publica").select("id").eq("slug", candidate).maybeSingle();
        if (!c2) { slug = candidate; break; }
        counter++;
      }
    }
  } else if (existing.slug) {
    slug = existing.slug;
  }

  // Allowlist sensitive fields to match server-side sync_loja_publica() sanitization.
  // loja_publica is publicly readable, so never write raw rows here.
  const p: any = profileRes.data || {};
  const safeProfile = {
    id: p.id,
    nome_negocio: p.nome_negocio,
    descricao_negocio: p.descricao_negocio,
    logo_url: p.logo_url,
    banner_url: p.banner_url,
    email: p.email,
    telefone: p.telefone,
    endereco: p.endereco,
    whatsapp: p.whatsapp,
    instagram: p.instagram,
    facebook: p.facebook,
    cor_primaria: p.cor_primaria,
    cor_secundaria: p.cor_secundaria,
    cor_fundo: p.cor_fundo,
    politica_cancelamento: p.politica_cancelamento,
    politica_privacidade: p.politica_privacidade,
    termos_uso: p.termos_uso,
    full_name: p.full_name,
  };

  const safeProfissionais = (profRes.data || []).map((pr: any) => ({
    id: pr.id,
    nome: pr.nome,
    descricao: pr.descricao,
    foto_perfil_url: pr.foto_perfil_url,
    cor: pr.cor,
    servicos_ids: pr.servicos_ids,
    ativo: pr.ativo,
  }));

  const safeHorarios = (horariosRes.data || []).map((ch: any) => ({
    dia_semana: ch.dia_semana,
    horario_inicio: ch.horario_inicio,
    horario_fim: ch.horario_fim,
    intervalo_inicio: ch.intervalo_inicio,
    intervalo_fim: ch.intervalo_fim,
    tempo_buffer: ch.tempo_buffer,
    ativo: ch.ativo,
  }));

  const safeBloqueios = (bloqueiosRes.data || []).map((bh: any) => ({
    id: bh.id,
    prestador_id: bh.prestador_id,
    profissional_id: bh.profissional_id,
    data_inicio: bh.data_inicio,
    data_fim: bh.data_fim,
    tipo: bh.tipo,
    ativo: bh.ativo,
  }));

  // If provider is blocked, mark loja inactive and skip publishing snapshot.
  if (p.bloqueado === true) {
    await supabase
      .from("loja_publica")
      .update({ ativa: false, updated_at: new Date().toISOString() })
      .eq("prestador_id", userId);
    return slug;
  }

  const payload = {
    prestador_id: userId,
    prestador_info: safeProfile as any,
    servicos: (servicosRes.data || []) as any,
    profissionais: safeProfissionais as any,
    configuracoes_horario_json: JSON.stringify(safeHorarios),
    bloqueios_horario: safeBloqueios as any,
    agendamentos: [],
    ativa: true,
    slug,
    updated_at: new Date().toISOString(),
  };

  if (existing) {
    const { error } = await supabase.from("loja_publica").update(payload).eq("prestador_id", userId);
    if (error) throw error;
  } else {
    const { error } = await supabase.from("loja_publica").insert(payload);
    if (error) throw error;
  }

  return slug;
}

export async function getLojaPublicaData(prestadorId: string) {
  const { data, error } = await supabase
    .from("loja_publica")
    .select("*")
    .eq("prestador_id", prestadorId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function getLojaBySlug(slug: string) {
  const { data, error } = await supabase
    .from("loja_publica")
    .select("*")
    .eq("slug", slug)
    .eq("ativa", true)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function getSlugForPrestador(prestadorId: string): Promise<string | null> {
  const { data } = await supabase
    .from("loja_publica")
    .select("slug")
    .eq("prestador_id", prestadorId)
    .maybeSingle();
  return data?.slug || null;
}
