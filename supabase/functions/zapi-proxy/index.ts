import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

const ZAPI_BASE = "https://api.z-api.io";

// Actions allowed without authentication (public booking confirmation only)
const PUBLIC_ACTIONS = new Set(["send-text"]);
// Template types allowed from public callers
const PUBLIC_TEMPLATE_TYPES = new Set(["confirmacao"]);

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

    // Determine the target user_id with proper authorization
    let targetUserId: string | null = null;
    let isAuthenticated = false;

    // Try to authenticate via JWT first
    if (authHeader?.startsWith("Bearer ")) {
      const userClient = createClient(supabaseUrl, supabaseAnonKey, {
        global: { headers: { Authorization: authHeader } },
      });
      const token = authHeader.replace("Bearer ", "");
      const { data: claims, error: claimsError } = await userClient.auth.getClaims(token);
      if (!claimsError && claims?.claims?.sub) {
        targetUserId = claims.claims.sub;
        isAuthenticated = true;
      }
    }

    // For unauthenticated requests, only allow specific public actions
    if (!isAuthenticated) {
      if (!PUBLIC_ACTIONS.has(action)) {
        return new Response(JSON.stringify({ error: "Authentication required" }), {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      // For public send-text, only allow template-based confirmations (not arbitrary messages)
      if (action === "send-text") {
        if (!tipo || !PUBLIC_TEMPLATE_TYPES.has(tipo) || !template_vars) {
          return new Response(JSON.stringify({ error: "Public access only allowed for booking confirmations via templates" }), {
            status: 403,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        // 🔒 SEGURANÇA [VULN-3]: amarrar o envio público a um agendamento real (CWE-639)
        // Antes, qualquer um podia mandar WhatsApp por qualquer instância passando user_id arbitrário.
        if (!user_id || !agendamento_id || !phone) {
          return new Response(JSON.stringify({ error: "Missing user_id, agendamento_id or phone" }), {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        const verifier = createClient(supabaseUrl, supabaseServiceKey);
        const cleanPhoneCheck = String(phone).replace(/\D/g, "").slice(-11);
        const { data: ag } = await verifier
          .from("agendamentos")
          .select("id, prestador_id, cliente_telefone, created_at")
          .eq("id", agendamento_id)
          .eq("prestador_id", user_id)
          .gte("created_at", new Date(Date.now() - 5 * 60 * 1000).toISOString())
          .maybeSingle();
        if (!ag || ag.cliente_telefone.replace(/\D/g, "").slice(-11) !== cleanPhoneCheck) {
          return new Response(JSON.stringify({ error: "Booking not found or mismatched" }), {
            status: 403,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }

        const rateLimitChecks = [
          verifier.rpc("enforce_abuse_rate_limit", {
            p_scope: "whatsapp_public_confirmation_booking_10min",
            p_identifier: String(agendamento_id),
            p_max_attempts: 3,
            p_window: "00:10:00",
            p_metadata: { user_id, agendamento_id },
          }),
          verifier.rpc("enforce_abuse_rate_limit", {
            p_scope: "whatsapp_public_confirmation_phone_hour",
            p_identifier: `${user_id}:${cleanPhoneCheck}`,
            p_max_attempts: 6,
            p_window: "01:00:00",
            p_metadata: { user_id, agendamento_id },
          }),
        ];
        const rateLimitResults = await Promise.all(rateLimitChecks);
        if (rateLimitResults.some((result) => result.error)) {
          return new Response(JSON.stringify({ error: "Too many attempts" }), {
            status: 429,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }

        targetUserId = user_id;
      }
    } else {
      // Authenticated: use the authenticated user's ID, ignore body user_id
      // Exception: admins can act on behalf of other users
      if (user_id && user_id !== targetUserId) {
        // Check if caller is admin
        const adminClient = createClient(supabaseUrl, supabaseServiceKey);
        const { data: roleData } = await adminClient
          .from("user_roles")
          .select("role")
          .eq("user_id", targetUserId)
          .eq("role", "admin")
          .maybeSingle();
        if (roleData) {
          targetUserId = user_id; // Admin can act on behalf
        }
        // Non-admins: targetUserId stays as their own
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

      // Also save to zapi_messages for chat history
      await adminClient.from("zapi_messages").insert({
        user_id: targetUserId,
        phone: cleanPhone,
        direction: "outgoing",
        message_type: "text",
        body: finalMessage,
        zapi_message_id: data?.messageId || null,
        is_automation: !!tipo,
      });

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

    if (action === "get-chats") {
      const page = body.page || 1;
      const pageSize = body.pageSize || 50;
      const res = await fetch(`${baseUrl}/chats?page=${page}&pageSize=${pageSize}`, {
        headers: { "Client-Token": clientToken },
      });
      const data = await res.json();
      return new Response(JSON.stringify(data), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "send-image") {
      if (!body.phone || !body.image) {
        return new Response(JSON.stringify({ error: "Missing phone or image URL" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      let cleanPhone = body.phone.replace(/\D/g, "");
      if (cleanPhone.length === 11 || cleanPhone.length === 10) {
        cleanPhone = "55" + cleanPhone;
      }
      const payload: Record<string, string> = { phone: cleanPhone, image: body.image };
      if (body.caption) payload.caption = body.caption;

      const res = await fetch(`${baseUrl}/send-image`, {
        method: "POST",
        headers: { "Client-Token": clientToken, "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      // Save outgoing message
      await adminClient.from("zapi_messages").insert({
        user_id: targetUserId,
        phone: cleanPhone,
        direction: "outgoing",
        message_type: "image",
        body: body.caption || null,
        media_url: body.image,
        media_mime: "image/jpeg",
        zapi_message_id: data?.messageId || null,
        is_automation: false,
      });

      return new Response(JSON.stringify(data), {
        status: res.status,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "send-audio") {
      if (!body.phone || !body.audio) {
        return new Response(JSON.stringify({ error: "Missing phone or audio URL" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      let cleanPhone = body.phone.replace(/\D/g, "");
      if (cleanPhone.length === 11 || cleanPhone.length === 10) {
        cleanPhone = "55" + cleanPhone;
      }

      const res = await fetch(`${baseUrl}/send-audio`, {
        method: "POST",
        headers: { "Client-Token": clientToken, "Content-Type": "application/json" },
        body: JSON.stringify({ phone: cleanPhone, audio: body.audio }),
      });
      const data = await res.json();

      // Save outgoing message
      await adminClient.from("zapi_messages").insert({
        user_id: targetUserId,
        phone: cleanPhone,
        direction: "outgoing",
        message_type: "audio",
        media_url: body.audio,
        media_mime: "audio/ogg",
        zapi_message_id: data?.messageId || null,
        is_automation: false,
      });

      return new Response(JSON.stringify(data), {
        status: res.status,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "get-contact-photo") {
      if (!body.contactPhone) {
        return new Response(JSON.stringify({ error: "Missing contactPhone" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      let cleanPhone = body.contactPhone.replace(/\D/g, "");
      if (cleanPhone.length === 11 || cleanPhone.length === 10) {
        cleanPhone = "55" + cleanPhone;
      }
      const res = await fetch(`${baseUrl}/profile-picture/${cleanPhone}`, {
        headers: { "Client-Token": clientToken },
      });
      const data = await res.json();
      return new Response(JSON.stringify(data), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "setup-webhooks") {
      const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
      const webhookUrl = `${supabaseUrl}/functions/v1/zapi-webhook`;

      // Set received webhook
      const r1 = await fetch(`${baseUrl}/update-webhook-received`, {
        method: "PUT",
        headers: { "Client-Token": clientToken, "Content-Type": "application/json" },
        body: JSON.stringify({ value: webhookUrl }),
      });

      // Set send webhook (to track outgoing from phone)
      const r2 = await fetch(`${baseUrl}/update-webhook-delivery`, {
        method: "PUT",
        headers: { "Client-Token": clientToken, "Content-Type": "application/json" },
        body: JSON.stringify({ value: webhookUrl }),
      });

      // Enable notify-sent-by-me so we capture outgoing messages from the phone
      const r3 = await fetch(`${baseUrl}/update-notify-sent-by-me`, {
        method: "PUT",
        headers: { "Client-Token": clientToken, "Content-Type": "application/json" },
        body: JSON.stringify({ value: true }),
      });

      return new Response(JSON.stringify({
        webhookUrl,
        received: r1.ok,
        delivery: r2.ok,
        notifySentByMe: r3.ok,
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: `Unknown action: ${action}` }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    // 🔒 SEGURANÇA [VULN-8]: mensagem genérica ao cliente (CWE-209)
    console.error("zapi-proxy error:", err);
    return new Response(JSON.stringify({ error: "Internal error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});