import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  // Only accept POST
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  try {
    // Validate webhook token if configured
    const webhookSecret = Deno.env.get("ZAPI_WEBHOOK_SECRET");
    if (webhookSecret) {
      const incomingToken = req.headers.get("x-webhook-secret") || req.headers.get("authorization");
      if (incomingToken !== webhookSecret && incomingToken !== `Bearer ${webhookSecret}`) {
        return new Response(JSON.stringify({ error: "Invalid webhook secret" }), {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const admin = createClient(supabaseUrl, serviceKey);

    const body = await req.json();

    // Z-API webhook payload structure
    // Common fields: phone, instanceId, messageId, text (or image/audio/video/document)
    const {
      phone,
      instanceId,
      messageId,
      text,
      image,
      audio,
      video,
      document: docMsg,
      fromMe,
      senderName,
      isGroup,
    } = body;

    // Skip group messages
    if (isGroup) {
      return new Response(JSON.stringify({ ok: true, skipped: "group" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!phone || !instanceId) {
      return new Response(JSON.stringify({ ok: true, skipped: "missing fields" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Look up user_id by instance_id
    const { data: inst } = await admin
      .from("zapi_instances")
      .select("user_id")
      .eq("instance_id", instanceId)
      .single();

    if (!inst) {
      console.warn("No instance found for instanceId:", instanceId);
      return new Response(JSON.stringify({ ok: true, skipped: "unknown instance" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Determine message type and content
    let messageType = "text";
    let msgBody = text?.message || text || null;
    let mediaUrl: string | null = null;
    let mediaMime: string | null = null;

    if (image) {
      messageType = "image";
      mediaUrl = image.imageUrl || image.url || null;
      mediaMime = image.mimetype || "image/jpeg";
      if (image.caption) msgBody = image.caption;
    } else if (audio) {
      messageType = "audio";
      mediaUrl = audio.audioUrl || audio.url || null;
      mediaMime = audio.mimetype || "audio/ogg";
    } else if (video) {
      messageType = "video";
      mediaUrl = video.videoUrl || video.url || null;
      mediaMime = video.mimetype || "video/mp4";
      if (video.caption) msgBody = video.caption;
    } else if (docMsg) {
      messageType = "document";
      mediaUrl = docMsg.documentUrl || docMsg.url || null;
      mediaMime = docMsg.mimetype || "application/octet-stream";
      if (docMsg.fileName) msgBody = docMsg.fileName;
    }

    // If body is an object (Z-API sometimes sends text as { message: "..." })
    if (typeof msgBody === "object" && msgBody !== null) {
      msgBody = (msgBody as any).message || JSON.stringify(msgBody);
    }

    // Clean phone
    const cleanPhone = phone.replace(/\D/g, "");

    const direction = fromMe ? "outgoing" : "incoming";

    await admin.from("zapi_messages").insert({
      user_id: inst.user_id,
      phone: cleanPhone,
      direction,
      message_type: messageType,
      body: typeof msgBody === "string" ? msgBody : null,
      media_url: mediaUrl,
      media_mime: mediaMime,
      zapi_message_id: messageId || null,
      is_automation: false,
      contact_name: senderName || null,
    });

    return new Response(JSON.stringify({ ok: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("zapi-webhook error:", err);
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});