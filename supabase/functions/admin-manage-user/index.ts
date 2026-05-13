import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const ALLOWED_ORIGINS = [
  "https://bloom-calendar-app.lovable.app",
  "https://id-preview--f6de869f-a47c-41e2-ab17-7c7b436fd803.lovable.app",
  "http://localhost:8080",
];

function getCorsHeaders(req: Request) {
  const origin = req.headers.get("Origin") || "";
  const allowedOrigin = ALLOWED_ORIGINS.includes(origin) ? origin : "";
  return {
    "Access-Control-Allow-Origin": allowedOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Vary": "Origin",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
    "Referrer-Policy": "strict-origin-when-cross-origin",
  };
}

serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Não autorizado" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const supabaseUser = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );
    const { data: { user } } = await supabaseUser.auth.getUser();
    if (!user) {
      return new Response(JSON.stringify({ error: "Não autorizado" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: adminRole } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("role", "admin")
      .maybeSingle();

    if (!adminRole) {
      return new Response(JSON.stringify({ error: "Acesso negado" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json();
    const { action, target_user_id, motivo } = body;

    const logAction = async (actionName: string, details?: Record<string, unknown>) => {
      await supabaseAdmin.from("admin_logs").insert({
        admin_id: user.id,
        action: actionName,
        target_type: "user",
        target_id: target_user_id || null,
        details: details || {},
      });
    };

    // ===== CREATE USER =====
    if (action === "create_user") {
      const { email, password, full_name, telefone } = body;
      if (!email || !password) {
        return new Response(JSON.stringify({ error: "Email e senha são obrigatórios" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { data: newUser, error: createError } = await supabaseAdmin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: full_name || "" },
      });

      if (createError) {
        return new Response(JSON.stringify({ error: createError.message }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      if (telefone) {
        await supabaseAdmin
          .from("profiles")
          .update({ telefone })
          .eq("id", newUser.user!.id);
      }

      await logAction("create_user", { email, full_name });
      return new Response(JSON.stringify({ success: true, user_id: newUser.user!.id }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ===== UPDATE PROFILE =====
    if (action === "update_profile") {
      const { profile_data } = body;
      if (!target_user_id || !profile_data) {
        return new Response(JSON.stringify({ error: "Parâmetros inválidos" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const allowedFields = ["full_name", "email", "telefone", "nome_negocio", "endereco", "descricao_negocio", "instagram", "whatsapp", "facebook"];
      const sanitized: Record<string, unknown> = {};
      for (const key of allowedFields) {
        if (profile_data[key] !== undefined) {
          sanitized[key] = profile_data[key];
        }
      }

      const { error: updateError } = await supabaseAdmin
        .from("profiles")
        .update(sanitized)
        .eq("id", target_user_id);

      if (updateError) {
        return new Response(JSON.stringify({ error: updateError.message }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      await logAction("update_profile", sanitized);
      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ===== DELETE USER =====
    if (action === "delete_user") {
      if (!target_user_id) {
        return new Response(JSON.stringify({ error: "ID do usuário é obrigatório" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (target_user_id === user.id) {
        return new Response(JSON.stringify({ error: "Não pode deletar a si mesmo" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { error: deleteError } = await supabaseAdmin.auth.admin.deleteUser(target_user_id);
      if (deleteError) {
        return new Response(JSON.stringify({ error: deleteError.message }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      await logAction("delete_user");
      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ===== UPDATE AGENDAMENTO STATUS =====
    if (action === "update_agendamento_status") {
      const { agendamento_id, status } = body;
      if (!agendamento_id || !status) {
        return new Response(JSON.stringify({ error: "Parâmetros inválidos" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const validStatuses = ["agendado", "confirmado", "realizado", "cancelado"];
      if (!validStatuses.includes(status)) {
        return new Response(JSON.stringify({ error: "Status inválido" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { error: statusError } = await supabaseAdmin
        .from("agendamentos")
        .update({ status })
        .eq("id", agendamento_id);

      if (statusError) {
        return new Response(JSON.stringify({ error: statusError.message }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      await logAction("update_agendamento_status", { agendamento_id, status });
      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ===== DELETE AGENDAMENTO =====
    if (action === "delete_agendamento") {
      const { agendamento_id } = body;
      if (!agendamento_id) {
        return new Response(JSON.stringify({ error: "ID do agendamento é obrigatório" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { error: delError } = await supabaseAdmin
        .from("agendamentos")
        .delete()
        .eq("id", agendamento_id);

      if (delError) {
        return new Response(JSON.stringify({ error: delError.message }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      await logAction("delete_agendamento", { agendamento_id });
      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ===== DELETE SERVICO =====
    if (action === "delete_servico") {
      const { servico_id } = body;
      if (!servico_id) {
        return new Response(JSON.stringify({ error: "ID do serviço é obrigatório" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { error: delError } = await supabaseAdmin
        .from("servicos")
        .delete()
        .eq("id", servico_id);

      if (delError) {
        return new Response(JSON.stringify({ error: delError.message }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      await logAction("delete_servico", { servico_id });
      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ===== DELETE PROFISSIONAL =====
    if (action === "delete_profissional") {
      const { profissional_id } = body;
      if (!profissional_id) {
        return new Response(JSON.stringify({ error: "ID do profissional é obrigatório" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { error: delError } = await supabaseAdmin
        .from("profissionais")
        .delete()
        .eq("id", profissional_id);

      if (delError) {
        return new Response(JSON.stringify({ error: delError.message }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      await logAction("delete_profissional", { profissional_id });
      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ===== EXISTING ACTIONS =====
    if (!target_user_id || !action) {
      return new Response(JSON.stringify({ error: "Parâmetros inválidos" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "promote_admin") {
      const { data: existing } = await supabaseAdmin
        .from("user_roles")
        .select("id")
        .eq("user_id", target_user_id)
        .eq("role", "admin")
        .maybeSingle();

      if (!existing) {
        await supabaseAdmin.from("user_roles").insert({
          user_id: target_user_id,
          role: "admin",
        });
      }
      await logAction("promote_admin");
      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "remove_admin") {
      if (target_user_id === user.id) {
        return new Response(JSON.stringify({ error: "Não pode remover seu próprio admin" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      await supabaseAdmin
        .from("user_roles")
        .delete()
        .eq("user_id", target_user_id)
        .eq("role", "admin");
      await logAction("remove_admin");
      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "block_user") {
      await supabaseAdmin
        .from("profiles")
        .update({
          bloqueado: true,
          bloqueado_em: new Date().toISOString(),
          motivo_bloqueio: motivo || null,
        })
        .eq("id", target_user_id);
      await logAction("block_user", { motivo: motivo || null });
      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "unblock_user") {
      await supabaseAdmin
        .from("profiles")
        .update({
          bloqueado: false,
          bloqueado_em: null,
          motivo_bloqueio: null,
        })
        .eq("id", target_user_id);
      await logAction("unblock_user");
      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "disable_user") {
      await supabaseAdmin.auth.admin.updateUserById(target_user_id, {
        ban_duration: "876000h",
      });
      await logAction("disable_user");
      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "enable_user") {
      await supabaseAdmin.auth.admin.updateUserById(target_user_id, {
        ban_duration: "none",
      });
      await logAction("enable_user");
      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Ação inválida" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    // 🔒 SEGURANÇA [VULN-8]: nunca expor stack/error.message (CWE-209)
    console.error("admin-manage-user error:", error);
    return new Response(JSON.stringify({ error: "Internal error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
