import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, apikey",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function privacyName(name: string): string {
  if (!name) return "Cliente";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase() + ".";
  return parts[0] + " " + parts[parts.length - 1].charAt(0).toUpperCase() + ".";
}

function clientId(telefone: string): string {
  // simple hash-like id from phone
  let h = 0;
  for (let i = 0; i < telefone.length; i++) {
    h = ((h << 5) - h + telefone.charCodeAt(i)) | 0;
  }
  return "guest_" + Math.abs(h).toString(36);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // --- Auth via Bearer key ---
    const authHeader = req.headers.get("authorization") ?? "";
    if (!authHeader.startsWith("Bearer ")) {
      return json({ error: "Missing Authorization Bearer token" }, 401);
    }
    const rawKey = authHeader.slice(7).trim();
    if (!rawKey) return json({ error: "Empty key" }, 401);

    const keyHash = await sha256Hex(rawKey);

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const sb = createClient(supabaseUrl, serviceRoleKey);

    // Validate key
    const { data: keyRow, error: keyErr } = await sb
      .from("external_api_keys")
      .select("id, user_id, scopes")
      .eq("key_hash", keyHash)
      .is("revoked_at", null)
      .maybeSingle();

    if (keyErr || !keyRow) {
      return json({ error: "Invalid or revoked API key" }, 401);
    }

    // Update last_used_at (fire-and-forget)
    sb.from("external_api_keys").update({ last_used_at: new Date().toISOString() }).eq("id", keyRow.id).then(() => {});

    const userId = keyRow.user_id;

    // --- Parse params ---
    let params: Record<string, unknown> = {};
    if (req.method === "POST") {
      try { params = await req.json(); } catch { /* empty */ }
    }
    const url = new URL(req.url);
    const p = (k: string, def: number, max?: number) => {
      const v = Number(params[k] ?? url.searchParams.get(k) ?? def);
      return max ? Math.min(Math.max(1, v), max) : Math.max(1, v);
    };

    const windowDays = p("window_days", 365, 365);
    const maxCustomers = p("max_customers", 5000, 5000);
    const maxActivities = p("max_activities", 20000, 20000);
    const topProducts = p("top_products", 20, 50);

    const since = new Date();
    since.setDate(since.getDate() - windowDays);
    const sinceISO = since.toISOString();

    // --- Fetch data ---
    const [agRes, svRes, avRes, cpRes] = await Promise.all([
      sb.from("agendamentos").select("id, created_at, data_hora, data_fim, status, valor_final, cliente_nome, cliente_telefone, servico_id, profissional_id")
        .eq("prestador_id", userId).gte("created_at", sinceISO).order("created_at", { ascending: false }).limit(maxActivities),
      sb.from("servicos").select("id, nome, ativo").eq("prestador_id", userId).eq("ativo", true),
      sb.from("avaliacoes").select("id, created_at, nota, cliente_nome, agendamento_id")
        .eq("prestador_id", userId).gte("created_at", sinceISO).order("created_at", { ascending: false }).limit(5000),
      sb.from("cupons").select("id").eq("prestador_id", userId).eq("ativo", true),
    ]);

    const agendamentos = agRes.data ?? [];
    const servicos = svRes.data ?? [];
    const avaliacoes = avRes.data ?? [];
    const cuponsAtivos = cpRes.data?.length ?? 0;

    // --- Summary ---
    const concluidos = agendamentos.filter((a) => a.status === "concluido");
    const cancelados = agendamentos.filter((a) => a.status === "cancelado");
    const noShows = agendamentos.filter((a) => a.status === "no_show");
    const gmv = concluidos.reduce((s, a) => s + (Number(a.valor_final) || 0), 0);
    const uniquePhones = new Set(agendamentos.map((a) => a.cliente_telefone));

    // occupancy_rate: ratio of concluded vs total non-cancelled
    const nonCancelled = agendamentos.filter((a) => a.status !== "cancelado");
    const occupancyRate = nonCancelled.length > 0 ? Math.round((concluidos.length / nonCancelled.length) * 100) / 100 : 0;

    const summary = {
      servicos_active: servicos.length,
      agendamentos_in_window: agendamentos.length,
      agendamentos_concluidos: concluidos.length,
      agendamentos_cancelados: cancelados.length,
      no_show_count: noShows.length,
      gmv: Math.round(gmv * 100) / 100,
      avg_ticket: concluidos.length > 0 ? Math.round((gmv / concluidos.length) * 100) / 100 : 0,
      unique_customers: uniquePhones.size,
      active_cupons: cuponsAtivos,
      occupancy_rate: occupancyRate,
    };

    // --- Customers ---
    const custMap = new Map<string, {
      external_id: string; display_name: string; first_seen_at: string; last_seen_at: string;
      lifetime_value: number; interactions_count: number; no_show: boolean; status: string;
    }>();

    for (const a of agendamentos) {
      const cid = clientId(a.cliente_telefone);
      let c = custMap.get(cid);
      if (!c) {
        c = {
          external_id: cid,
          display_name: privacyName(a.cliente_nome),
          first_seen_at: a.created_at,
          last_seen_at: a.created_at,
          lifetime_value: 0,
          interactions_count: 0,
          no_show: false,
          status: "active",
        };
        custMap.set(cid, c);
      }
      c.interactions_count++;
      if (a.created_at < c.first_seen_at) c.first_seen_at = a.created_at;
      if (a.created_at > c.last_seen_at) c.last_seen_at = a.created_at;
      if (a.status === "concluido") c.lifetime_value += Number(a.valor_final) || 0;
      if (a.status === "no_show") c.no_show = true;
    }

    // p90 LTV
    const ltvs = [...custMap.values()].map((c) => c.lifetime_value).sort((a, b) => a - b);
    const p90 = ltvs.length > 0 ? ltvs[Math.floor(ltvs.length * 0.9)] : Infinity;

    const customers = [...custMap.values()]
      .sort((a, b) => b.lifetime_value - a.lifetime_value)
      .slice(0, maxCustomers)
      .map((c) => {
        const tags: string[] = [];
        if (c.lifetime_value > p90) tags.push("vip");
        if (c.interactions_count >= 3) tags.push("recorrente");
        if (c.no_show) tags.push("no_show");
        return { ...c, lifetime_value: Math.round(c.lifetime_value * 100) / 100, tags, no_show: undefined };
      });

    // --- Recent Activity ---
    const recentActivity: unknown[] = [];
    for (const a of agendamentos.slice(0, maxActivities)) {
      recentActivity.push({
        activity_type: "booking",
        occurred_at: a.created_at,
        value: Number(a.valor_final) || 0,
        dedupe_id: `agendatize:booking:${a.id}`,
        payload: { status: a.status, servico_id: a.servico_id, data_hora: a.data_hora },
      });
    }
    for (const av of avaliacoes) {
      recentActivity.push({
        activity_type: "review",
        occurred_at: av.created_at,
        value: av.nota,
        dedupe_id: `agendatize:review:${av.id}`,
        payload: { agendamento_id: av.agendamento_id, nota: av.nota },
      });
    }
    recentActivity.sort((a: any, b: any) => (b.occurred_at > a.occurred_at ? 1 : -1));

    // --- Products ---
    const prodMap = new Map<string, { external_id: string; name: string; orders_count: number; revenue: number; buyers: Set<string>; last_order_at: string }>();
    for (const a of concluidos) {
      const sid = a.servico_id;
      let p = prodMap.get(sid);
      if (!p) {
        const svc = servicos.find((s) => s.id === sid);
        p = { external_id: sid, name: svc?.nome ?? "Serviço removido", orders_count: 0, revenue: 0, buyers: new Set(), last_order_at: a.data_hora };
        prodMap.set(sid, p);
      }
      p.orders_count++;
      p.revenue += Number(a.valor_final) || 0;
      p.buyers.add(clientId(a.cliente_telefone));
      if (a.data_hora > p.last_order_at) p.last_order_at = a.data_hora;
    }

    const allProds = [...prodMap.values()].sort((a, b) => b.revenue - a.revenue);
    const topProds = allProds.slice(0, topProducts).map((p) => ({
      external_id: p.external_id,
      name: p.name,
      orders_count: p.orders_count,
      revenue: Math.round(p.revenue * 100) / 100,
      unique_buyers: p.buyers.size,
      last_order_at: p.last_order_at,
      is_other: false,
    }));

    if (allProds.length > topProducts) {
      const rest = allProds.slice(topProducts);
      topProds.push({
        external_id: "_other",
        name: "Outros",
        orders_count: rest.reduce((s, p) => s + p.orders_count, 0),
        revenue: Math.round(rest.reduce((s, p) => s + p.revenue, 0) * 100) / 100,
        unique_buyers: new Set(rest.flatMap((p) => [...p.buyers])).size,
        last_order_at: rest.reduce((lat, p) => (p.last_order_at > lat ? p.last_order_at : lat), rest[0].last_order_at),
        is_other: true,
      });
    }

    return json({
      app: "agendatize",
      summary,
      customers,
      recent_activity: recentActivity.slice(0, maxActivities),
      products: topProds,
    });
  } catch (e) {
    console.error("app-context error:", e);
    return json({ error: "Internal server error" }, 500);
  }
});