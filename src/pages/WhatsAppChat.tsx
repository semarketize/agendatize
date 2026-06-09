import { useState, useEffect, useRef, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  MessageCircle, Send, Image, Mic, MicOff, ArrowLeft,
  Phone, WifiOff, Search, Bot, Loader2
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useNavigate } from "react-router-dom";

interface ZapiChat {
  phone: string;
  name: string;
  unread: string;
  lastMessageTime: string;
  profileThumbnail?: string;
  isGroup?: boolean;
}

interface ZapiMessage {
  id: string;
  phone: string;
  direction: "incoming" | "outgoing";
  message_type: string;
  body: string | null;
  media_url: string | null;
  media_mime: string | null;
  is_automation: boolean;
  contact_name: string | null;
  created_at: string;
}

export default function WhatsAppChat() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [selectedChat, setSelectedChat] = useState<ZapiChat | null>(null);
  const [messageText, setMessageText] = useState("");
  const [sending, setSending] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [recording, setRecording] = useState(false);
  const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  // Check if instance is connected
  const { data: instance, isLoading: loadingInstance } = useQuery({
    queryKey: ["zapi-instance", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("zapi_instances")
        .select("id, connected, instance_name, phone_connected, message_templates")
        .eq("user_id", user!.id)
        .maybeSingle();
      return data;
    },
    enabled: !!user?.id,
  });

  // Fetch chats from Z-API
  const { data: chats, isLoading: loadingChats, refetch: refetchChats } = useQuery({
    queryKey: ["zapi-chats", user?.id],
    queryFn: async () => {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await supabase.functions.invoke("zapi-proxy", {
        body: { action: "get-chats", page: 1, pageSize: 50 },
      });
      if (res.error) throw res.error;
      const result = res.data;
      return Array.isArray(result) ? result as ZapiChat[] : [];
    },
    enabled: !!instance?.connected,
    refetchInterval: 30000,
  });

  // Fetch messages from our DB for selected chat
  const { data: messages, refetch: refetchMessages } = useQuery({
    queryKey: ["zapi-messages", user?.id, selectedChat?.phone],
    queryFn: async () => {
      const cleanPhone = selectedChat!.phone.replace(/\D/g, "");
      const { data, error } = await supabase
        .from("zapi_messages")
        .select("*")
        .eq("user_id", user!.id)
        .eq("phone", cleanPhone)
        .order("created_at", { ascending: true })
        .limit(200);
      if (error) throw error;
      return (data || []) as ZapiMessage[];
    },
    enabled: !!user?.id && !!selectedChat?.phone,
  });

  // Realtime subscription for new messages
  useEffect(() => {
    if (!user?.id) return;

    const channel = supabase
      .channel("zapi-messages-realtime")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "zapi_messages",
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          refetchMessages();
          refetchChats();
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [user?.id, refetchMessages, refetchChats]);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const callProxy = useCallback(async (body: Record<string, unknown>) => {
    const res = await supabase.functions.invoke("zapi-proxy", { body });
    if (res.error) throw res.error;
    return res.data;
  }, []);

  const handleSendText = async () => {
    if (!messageText.trim() || !selectedChat) return;
    setSending(true);
    try {
      await callProxy({
        action: "send-text",
        phone: selectedChat.phone,
        message: messageText.trim(),
      });
      setMessageText("");
      setTimeout(() => refetchMessages(), 500);
    } catch (err: any) {
      toast.error("Erro ao enviar mensagem");
    } finally {
      setSending(false);
    }
  };

  const handleSendImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedChat || !user) return;
    setSending(true);
    try {
      const path = `${user.id}/${Date.now()}_${file.name}`;
      const { error: uploadErr } = await supabase.storage
        .from("whatsapp-media")
        .upload(path, file);
      if (uploadErr) throw uploadErr;

      const { data: urlData } = supabase.storage
        .from("whatsapp-media")
        .getPublicUrl(path);

      await callProxy({
        action: "send-image",
        phone: selectedChat.phone,
        image: urlData.publicUrl,
        caption: "",
      });
      setTimeout(() => refetchMessages(), 500);
      toast.success("Imagem enviada!");
    } catch (err: any) {
      toast.error("Erro ao enviar imagem");
    } finally {
      setSending(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleStartRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream, { mimeType: "audio/webm" });
      audioChunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach(t => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: "audio/ogg" });
        await handleSendAudioBlob(blob);
      };
      recorder.start();
      setMediaRecorder(recorder);
      setRecording(true);
    } catch {
      toast.error("Não foi possível acessar o microfone");
    }
  };

  const handleStopRecording = () => {
    if (mediaRecorder && mediaRecorder.state !== "inactive") {
      mediaRecorder.stop();
    }
    setRecording(false);
    setMediaRecorder(null);
  };

  const handleSendAudioBlob = async (blob: Blob) => {
    if (!selectedChat || !user) return;
    setSending(true);
    try {
      const path = `${user.id}/${Date.now()}_audio.ogg`;
      const { error: uploadErr } = await supabase.storage
        .from("whatsapp-media")
        .upload(path, blob, { contentType: "audio/ogg" });
      if (uploadErr) throw uploadErr;

      const { data: urlData } = supabase.storage
        .from("whatsapp-media")
        .getPublicUrl(path);

      await callProxy({
        action: "send-audio",
        phone: selectedChat.phone,
        audio: urlData.publicUrl,
      });
      setTimeout(() => refetchMessages(), 500);
      toast.success("Áudio enviado!");
    } catch {
      toast.error("Erro ao enviar áudio");
    } finally {
      setSending(false);
    }
  };

  const formatTime = (ts: string) => {
    try {
      const d = new Date(ts);
      if (isNaN(d.getTime())) {
        // Unix timestamp in seconds
        const unix = parseInt(ts);
        if (!isNaN(unix)) return new Date(unix * 1000).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
        return "";
      }
      return d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    } catch { return ""; }
  };

  const formatDate = (ts: string) => {
    try {
      const d = new Date(ts);
      return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
    } catch { return ""; }
  };

  const filteredChats = (chats || []).filter(c =>
    !c.isGroup && (
      !searchTerm ||
      c.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.phone?.includes(searchTerm)
    )
  );

  // Not connected state
  if (loadingInstance) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!instance || !instance.connected) {
    return (
      <div className="flex flex-col items-center justify-center h-[70vh] gap-5 p-8 text-center">
        <div className="h-20 w-20 rounded-2xl bg-gradient-to-br from-success/20 to-emerald-100 flex items-center justify-center">
          <WifiOff className="h-10 w-10 text-success" />
        </div>
        <h2 className="text-2xl font-bold text-foreground">WhatsApp não conectado</h2>
        <p className="text-muted-foreground max-w-md text-sm leading-relaxed">
          Para usar o chat do WhatsApp, você precisa primeiro conectar sua instância
          escaneando o QR Code nas configurações.
        </p>
        <Button onClick={() => navigate("/configuracoes?tab=whatsapp")} className="bg-gradient-to-r from-success to-emerald-500 hover:opacity-90 text-white shadow-sm">
          Ir para Configurações
        </Button>
      </div>
    );
  }

  const renderMessage = (msg: ZapiMessage) => {
    const isOut = msg.direction === "outgoing";

    return (
      <div
        key={msg.id}
        className={cn("flex mb-2", isOut ? "justify-end" : "justify-start")}
      >
        <div
          className={cn(
            "max-w-[75%] rounded-lg px-3 py-2 text-sm shadow-sm relative",
            isOut
              ? "bg-primary text-primary-foreground rounded-br-none"
              : "bg-card border rounded-bl-none"
          )}
        >
          {msg.is_automation && (
            <div className="flex items-center gap-1 mb-1">
              <Bot className="h-3 w-3" />
              <span className="text-[10px] opacity-70 font-medium">Automação</span>
            </div>
          )}

          {msg.message_type === "image" && msg.media_url && (
            <a href={msg.media_url} target="_blank" rel="noopener noreferrer">
              <img
                src={msg.media_url}
                alt="Imagem"
                className="rounded max-w-full max-h-60 mb-1"
                loading="lazy"
              />
            </a>
          )}

          {msg.message_type === "audio" && msg.media_url && (
            <audio controls className="max-w-full mb-1" preload="none">
              <source src={msg.media_url} type={msg.media_mime || "audio/ogg"} />
            </audio>
          )}

          {msg.message_type === "video" && msg.media_url && (
            <video controls className="rounded max-w-full max-h-60 mb-1" preload="none">
              <source src={msg.media_url} type={msg.media_mime || "video/mp4"} />
            </video>
          )}

          {msg.body && <p className="whitespace-pre-wrap break-words">{msg.body}</p>}

          <span className={cn(
            "text-[10px] mt-1 block text-right",
            isOut ? "opacity-70" : "text-muted-foreground"
          )}>
            {formatTime(msg.created_at)}
          </span>
        </div>
      </div>
    );
  };

  return (
    <div className="flex h-[calc(100vh-2rem)] md:h-[calc(100vh-1rem)] overflow-hidden rounded-lg border bg-background">
      {/* Chat List - hidden on mobile when a chat is selected */}
      <div className={cn(
        "w-full md:w-80 lg:w-96 border-r flex flex-col",
        selectedChat ? "hidden md:flex" : "flex"
      )}>
        {/* Search header */}
        <div className="p-3 border-b space-y-2">
          <div className="flex items-center gap-2">
            <MessageCircle className="h-5 w-5 text-primary" />
            <h2 className="font-semibold text-lg">WhatsApp</h2>
          </div>
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar conversa..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 h-9"
            />
          </div>
        </div>

        {/* Chat list */}
        <ScrollArea className="flex-1">
          {loadingChats ? (
            <div className="flex items-center justify-center p-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : filteredChats.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground text-sm">
              Nenhuma conversa encontrada
            </div>
          ) : (
            filteredChats.map((chat) => (
              <button
                key={chat.phone}
                onClick={() => setSelectedChat(chat)}
                className={cn(
                  "w-full flex items-center gap-3 p-3 hover:bg-muted/50 transition-colors text-left border-b",
                  selectedChat?.phone === chat.phone && "bg-muted"
                )}
              >
                <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                  {chat.profileThumbnail ? (
                    <img src={chat.profileThumbnail} alt="" className="h-10 w-10 rounded-full object-cover" />
                  ) : (
                    <Phone className="h-5 w-5 text-primary" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-medium text-sm truncate">
                      {chat.name || chat.phone}
                    </p>
                    <span className="text-[10px] text-muted-foreground shrink-0">
                      {chat.lastMessageTime ? formatTime(chat.lastMessageTime) : ""}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs text-muted-foreground truncate">{chat.phone}</p>
                    {parseInt(chat.unread || "0") > 0 && (
                      <Badge className="bg-primary text-primary-foreground text-[10px] px-1.5 py-0 h-[18px] min-w-[18px] flex items-center justify-center">
                        {chat.unread}
                      </Badge>
                    )}
                  </div>
                </div>
              </button>
            ))
          )}
        </ScrollArea>
      </div>

      {/* Chat area */}
      <div className={cn(
        "flex-1 flex flex-col",
        !selectedChat ? "hidden md:flex" : "flex"
      )}>
        {!selectedChat ? (
          <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground gap-2">
            <MessageCircle className="h-16 w-16 opacity-20" />
            <p className="text-lg font-medium">Selecione uma conversa</p>
            <p className="text-sm">Escolha um contato para iniciar ou continuar uma conversa</p>
          </div>
        ) : (
          <>
            {/* Chat header */}
            <div className="p-3 border-b flex items-center gap-3 bg-muted/30">
              <Button
                variant="ghost"
                size="icon"
                className="md:hidden shrink-0"
                onClick={() => setSelectedChat(null)}
              >
                <ArrowLeft className="h-5 w-5" />
              </Button>
              <div className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                {selectedChat.profileThumbnail ? (
                  <img src={selectedChat.profileThumbnail} alt="" className="h-9 w-9 rounded-full object-cover" />
                ) : (
                  <Phone className="h-4 w-4 text-primary" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-sm truncate">
                  {selectedChat.name || selectedChat.phone}
                </p>
                <p className="text-xs text-muted-foreground">{selectedChat.phone}</p>
              </div>
            </div>

            {/* Messages */}
            <ScrollArea className="flex-1 p-4 bg-muted/10">
              <div className="space-y-1">
                {(!messages || messages.length === 0) && (
                  <div className="text-center text-muted-foreground text-sm py-8">
                    Nenhuma mensagem registrada ainda.
                    <br />
                    <span className="text-xs">
                      Envie uma mensagem ou configure os webhooks nas Configurações
                      para receber mensagens aqui.
                    </span>
                  </div>
                )}
                {messages?.map(renderMessage)}
                <div ref={messagesEndRef} />
              </div>
            </ScrollArea>

            {/* Input bar */}
            <div className="p-3 border-t flex items-center gap-2 bg-background">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleSendImage}
              />
              <Button
                variant="ghost"
                size="icon"
                onClick={() => fileInputRef.current?.click()}
                disabled={sending}
                title="Enviar imagem"
              >
                <Image className="h-5 w-5" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={recording ? handleStopRecording : handleStartRecording}
                disabled={sending}
                title={recording ? "Parar gravação" : "Gravar áudio"}
                className={recording ? "text-destructive animate-pulse" : ""}
              >
                {recording ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
              </Button>
              <Input
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSendText();
                  }
                }}
                placeholder="Digite uma mensagem..."
                className="flex-1"
                disabled={sending || recording}
              />
              <Button
                size="icon"
                onClick={handleSendText}
                disabled={!messageText.trim() || sending}
              >
                {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}