import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

const ZAPI_BASE = "https://api.z-api.io";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const clientToken = Deno.env.get("ZAPI_CLIENT_TOKEN");
    if (!clientToken) {
      return new Response(JSON.stringify({ error: "ZAPI_CLIENT_TOKEN not configured" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const authHeader = req.headers.get("Authorization");
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

    const body = await req.json();
    const { action, user_id, phone, message, agendamento_id, tipo, template_vars } = body;

    if (!action) {
      return new Response(JSON.stringify({ error: "Missing action" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Determine the target user_id
    let targetUserId = user_id;

    // If no user_id provided, try to get it from the auth token
    if (!targetUserId && authHeader) {
      const userClient = createClient(supabaseUrl, supabaseAnonKey, {
        global: { headers: { Authorization: authHeader } },
      });
      const token = authHeader.replace("Bearer ", "");
      const { data: claims } = await userClient.auth.getClaims(token);
      if (claims?.claims?.sub) {
        targetUserId = claims.claims.sub;
      }
    }

    if (!targetUserId) {
      return new Response(JSON.stringify({ error: "No user identified" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Use service role to read instance credentials
    const adminClient = createClient(supabaseUrl, supabaseServiceKey);

    const { data: instance, error: instErr } = await adminClient
      .from("zapi_instances")
      .select("instance_id, instance_token, message_templates")
      .eq("user_id", targetUserId)
      .single();

    if (instErr || !instance) {
      return new Response(JSON.stringify({ error: "No Z-API instance configured for this user" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { instance_id: instId, instance_token: instToken } = instance;
    const messageTemplates = (instance as any).message_templates as Record<string, string> | null;
    const baseUrl = `${ZAPI_BASE}/instances/${instId}/token/${instToken}`;

    // Route actions
    if (action === "get-status") {
      const res = await fetch(`${baseUrl}/status`, {
        headers: { "Client-Token": clientToken },
      });
      const data = await res.json();

      // Update connected status in DB
      await adminClient
        .from("zapi_instances")
        .update({
          connected: !!data.connected,
          phone_connected: data.smartphoneConnected ? "connected" : null,
        })
        .eq("user_id", targetUserId);

      return new Response(JSON.stringify(data), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "get-qrcode") {
      const res = await fetch(`${baseUrl}/qr-code/image`, {
        headers: { "Client-Token": clientToken },
      });
      const data = await res.json();
      return new Response(JSON.stringify(data), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "send-text") {
      // If template_vars provided and tipo matches a template, build from template
      let finalMessage = message;
      if (!finalMessage && template_vars && tipo && messageTemplates) {
        const tpl = messageTemplates[tipo];
        if (tpl) {
          const vars = template_vars as Record<string, string>;
          finalMessage = tpl
            .replace(/\{cliente_nome\}/g, vars.cliente_nome || "")
            .replace(/\{nome_negocio\}/g, vars.nome_negocio || "")
            .replace(/\{data\}/g, vars.data || "")
            .replace(/\{hora\}/g, vars.hora || "")
            .replace(/\{servico\}/g, vars.servico || "")
            .replace(/\{endereco_line\}/g, vars.endereco ? `\n📍 ${vars.endereco}` : "");
        }
      }

      if (!phone || !finalMessage) {
        return new Response(JSON.stringify({ error: "Missing phone or message/template" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Clean phone number - keep only digits, add country code if needed
      let cleanPhone = phone.replace(/\D/g, "");
      if (cleanPhone.length === 11 || cleanPhone.length === 10) {
        cleanPhone = "55" + cleanPhone;
      }

      const res = await fetch(`${baseUrl}/send-text`, {
        method: "POST",
        headers: {
          "Client-Token": clientToken,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ phone: cleanPhone, message: finalMessage }),
      });
      const data = await res.json();

      // Log the message if agendamento_id provided
      if (agendamento_id && tipo) {
        await adminClient.from("zapi_message_log").insert({
          user_id: targetUserId,
          agendamento_id,
          tipo,
          telefone_destino: cleanPhone,
          status: res.ok ? "sent" : "failed",
          error_details: res.ok ? null : JSON.stringify(data),
        });
      }

      return new Response(JSON.stringify(data), {
        status: res.status,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "disconnect") {
      const res = await fetch(`${baseUrl}/disconnect`, {
        method: "DELETE",
        headers: { "Client-Token": clientToken },
      });
      const data = await res.json();

      await adminClient
        .from("zapi_instances")
        .update({ connected: false, phone_connected: null })
        .eq("user_id", targetUserId);

      return new Response(JSON.stringify(data), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: `Unknown action: ${action}` }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("zapi-proxy error:", err);
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});