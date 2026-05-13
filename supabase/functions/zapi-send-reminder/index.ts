import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // 🔒 SEGURANÇA [VULN-2]: CRON_SECRET é OBRIGATÓRIO (fail-secure).
    // O fallback "backward compat" anterior permitia disparos não-autenticados → spam massivo (CWE-862).
    const expectedSecret = Deno.env.get("CRON_SECRET");
    if (!expectedSecret) {
      console.error("CRON_SECRET not configured — refusing to run");
      return new Response(JSON.stringify({ error: "Cron not configured" }), {
        status: 503,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const cronSecret = req.headers.get("x-cron-secret");
    const authHeader = req.headers.get("Authorization");
    let authorized = cronSecret === expectedSecret;
    if (!authorized && authHeader?.startsWith("Bearer ")) {
      const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
      const supabaseUrlCheck = Deno.env.get("SUPABASE_URL")!;
      const userClient = createClient(supabaseUrlCheck, supabaseAnonKey, {
        global: { headers: { Authorization: authHeader } },
      });
      const token = authHeader.replace("Bearer ", "");
      const { data: claims } = await userClient.auth.getClaims(token);
      // Only admins can trigger via Authorization header
      if (claims?.claims?.sub) {
        const adminDb = createClient(supabaseUrlCheck, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
        const { data: role } = await adminDb
          .from("user_roles")
          .select("role")
          .eq("user_id", claims.claims.sub)
          .eq("role", "admin")
          .maybeSingle();
        if (role) authorized = true;
      }
    }
    if (!authorized) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const clientToken = Deno.env.get("ZAPI_CLIENT_TOKEN");

    if (!clientToken) {
      return new Response(JSON.stringify({ error: "ZAPI_CLIENT_TOKEN not set" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const db = createClient(supabaseUrl, serviceKey);
    const now = new Date();

    // Fetch upcoming appointments in the next 25 hours that are not cancelled
    const futureLimit = new Date(now.getTime() + 25 * 60 * 60 * 1000).toISOString();

    const { data: agendamentos, error: agErr } = await db
      .from("agendamentos")
      .select("id, prestador_id, servico_id, data_hora, data_fim, cliente_nome, cliente_telefone, cliente_email, status, observacoes")
      .in("status", ["agendado", "confirmado"])
      .gte("data_hora", now.toISOString())
      .lte("data_hora", futureLimit);

    if (agErr) {
      console.error("Error fetching agendamentos:", agErr);
      return new Response(JSON.stringify({ error: agErr.message }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!agendamentos || agendamentos.length === 0) {
      return new Response(JSON.stringify({ processed: 0 }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Get unique prestador IDs
    const prestadorIds = [...new Set(agendamentos.map((a) => a.prestador_id))];

    // Fetch Z-API instances for these prestadores
    const { data: instances } = await db
      .from("zapi_instances")
      .select("user_id, instance_id, instance_token, connected, message_templates")
      .in("user_id", prestadorIds)
      .eq("connected", true);

    if (!instances || instances.length === 0) {
      return new Response(JSON.stringify({ processed: 0, reason: "no connected instances" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const instanceMap = new Map(instances.map((i) => [i.user_id, i]));

    // Fetch profiles for business names
    const { data: profiles } = await db
      .from("profiles")
      .select("id, nome_negocio, endereco")
      .in("id", prestadorIds);

    const profileMap = new Map((profiles || []).map((p) => [p.id, p]));

    // Fetch service names
    const servicoIds = [...new Set(agendamentos.map((a) => a.servico_id))];
    const { data: servicos } = await db
      .from("servicos")
      .select("id, nome")
      .in("id", servicoIds);

    const servicoMap = new Map((servicos || []).map((s) => [s.id, s]));

    // Fetch already sent logs for these agendamentos
    const agIds = agendamentos.map((a) => a.id);
    const { data: sentLogs } = await db
      .from("zapi_message_log")
      .select("agendamento_id, tipo")
      .in("agendamento_id", agIds)
      .eq("status", "sent");

    const sentSet = new Set((sentLogs || []).map((l) => `${l.agendamento_id}:${l.tipo}`));

    let processed = 0;
    const ZAPI_BASE = "https://api.z-api.io";

    for (const ag of agendamentos) {
      const inst = instanceMap.get(ag.prestador_id);
      if (!inst) continue;

      const profile = profileMap.get(ag.prestador_id);
      const servico = servicoMap.get(ag.servico_id);
      const nomeNegocio = profile?.nome_negocio || "nosso estabelecimento";
      const endereco = profile?.endereco || "";
      const nomeServico = servico?.nome || "serviço";

      // Get templates (custom or defaults)
      const tpls = (inst as any).message_templates as Record<string, string> | null;
      const defaultTpls: Record<string, string> = {
        lembrete_1d: "Lembrete: seu agendamento em *{nome_negocio}* é amanhã! 📅 {data} às {hora}.\nServiço: {servico}.{endereco_line}",
        lembrete_1h: "Falta apenas 1 hora para seu agendamento em *{nome_negocio}*! ⏰ {hora}.{endereco_line}",
        lembrete_15m: "Seu agendamento em *{nome_negocio}* começa em 15 minutos! ⏰ {hora}.{endereco_line}",
      };

      const dataHora = new Date(ag.data_hora);
      const diffMs = dataHora.getTime() - now.getTime();
      const diffMin = diffMs / (1000 * 60);
      const diffHours = diffMin / 60;

      const dataStr = dataHora.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
      const horaStr = dataHora.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

      const buildMsg = (tipo: string): string => {
        const tpl = tpls?.[tipo] || defaultTpls[tipo] || "";
        return tpl
          .replace(/\{cliente_nome\}/g, ag.cliente_nome || "")
          .replace(/\{nome_negocio\}/g, nomeNegocio)
          .replace(/\{data\}/g, dataStr)
          .replace(/\{hora\}/g, horaStr)
          .replace(/\{servico\}/g, nomeServico)
          .replace(/\{endereco_line\}/g, endereco ? `\n📍 ${endereco}` : "")
          .trim();
      };

      // Determine which reminders to send
      const reminders: { tipo: string; message: string }[] = [];

      // 1 day before: 23h-25h window
      if (diffHours <= 25 && diffHours > 23 && !sentSet.has(`${ag.id}:lembrete_1d`)) {
        reminders.push({
          tipo: "lembrete_1d",
          message: buildMsg("lembrete_1d"),
        });
      }

      // 1 hour before: 45min-65min window
      if (diffMin <= 65 && diffMin > 45 && !sentSet.has(`${ag.id}:lembrete_1h`)) {
        reminders.push({
          tipo: "lembrete_1h",
          message: buildMsg("lembrete_1h"),
        });
      }

      // 15 min before: 5-20min window
      if (diffMin <= 20 && diffMin > 5 && !sentSet.has(`${ag.id}:lembrete_15m`)) {
        reminders.push({
          tipo: "lembrete_15m",
          message: buildMsg("lembrete_15m"),
        });
      }

      for (const reminder of reminders) {
        let cleanPhone = ag.cliente_telefone.replace(/\D/g, "");
        if (cleanPhone.length === 11 || cleanPhone.length === 10) {
          cleanPhone = "55" + cleanPhone;
        }

        const url = `${ZAPI_BASE}/instances/${inst.instance_id}/token/${inst.instance_token}/send-text`;

        try {
          const res = await fetch(url, {
            method: "POST",
            headers: {
              "Client-Token": clientToken,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ phone: cleanPhone, message: reminder.message }),
          });

          const resData = await res.json();

          await db.from("zapi_message_log").insert({
            user_id: ag.prestador_id,
            agendamento_id: ag.id,
            tipo: reminder.tipo,
            telefone_destino: cleanPhone,
            status: res.ok ? "sent" : "failed",
            error_details: res.ok ? null : JSON.stringify(resData),
          });

          processed++;
        } catch (sendErr) {
          console.error(`Failed to send ${reminder.tipo} for ${ag.id}:`, sendErr);
          await db.from("zapi_message_log").insert({
            user_id: ag.prestador_id,
            agendamento_id: ag.id,
            tipo: reminder.tipo,
            telefone_destino: cleanPhone,
            status: "failed",
            error_details: sendErr.message,
          });
        }
      }
    }

    return new Response(JSON.stringify({ processed }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    // 🔒 SEGURANÇA [VULN-8]: nunca vazar mensagem interna (CWE-209)
    console.error("zapi-send-reminder error:", err);
    return new Response(JSON.stringify({ error: "Internal error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});