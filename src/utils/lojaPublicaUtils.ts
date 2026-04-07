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
  const [profileRes, servicosRes, profRes, horariosRes, bloqueiosRes, agendRes] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", userId).single(),
    supabase.from("servicos").select("*").eq("prestador_id", userId).eq("ativo", true),
    supabase.from("profissionais").select("*").eq("owner_id", userId).eq("ativo", true),
    supabase.from("configuracao_horario").select("*").eq("prestador_id", userId).is("profissional_id", null),
    supabase.from("bloqueio_horario").select("*").eq("prestador_id", userId).eq("ativo", true),
    supabase.from("agendamentos").select("*").eq("prestador_id", userId).gte("data_hora", new Date().toISOString()),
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

  const payload = {
    prestador_id: userId,
    prestador_info: profileRes.data as any,
    servicos: (servicosRes.data || []) as any,
    profissionais: (profRes.data || []) as any,
    configuracoes_horario_json: JSON.stringify(horariosRes.data || []),
    bloqueios_horario: (bloqueiosRes.data || []) as any,
    agendamentos: (agendRes.data || []) as any,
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
