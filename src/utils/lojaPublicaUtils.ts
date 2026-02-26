import { supabase } from "@/integrations/supabase/client";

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

  const payload = {
    prestador_id: userId,
    prestador_info: profileRes.data as any,
    servicos: (servicosRes.data || []) as any,
    profissionais: (profRes.data || []) as any,
    configuracoes_horario_json: JSON.stringify(horariosRes.data || []),
    bloqueios_horario: (bloqueiosRes.data || []) as any,
    agendamentos: (agendRes.data || []) as any,
    ativa: true,
    updated_at: new Date().toISOString(),
  };

  const { data: existing } = await supabase
    .from("loja_publica")
    .select("id")
    .eq("prestador_id", userId)
    .maybeSingle();

  if (existing) {
    const { error } = await supabase.from("loja_publica").update(payload).eq("prestador_id", userId);
    if (error) throw error;
  } else {
    const { error } = await supabase.from("loja_publica").insert(payload);
    if (error) throw error;
  }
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
