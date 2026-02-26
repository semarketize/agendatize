import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Loader2, Send, Bell } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { toast } from "sonner";

export default function AdminNotificacoes() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [target, setTarget] = useState<string>("all");

  const { data: notifications, isLoading } = useQuery({
    queryKey: ["admin-notifications"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("platform_notifications")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data;
    },
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("platform_notifications").insert({
        admin_id: user!.id,
        title,
        message,
        target: target as "all" | "prestadores",
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Comunicado enviado!");
      setTitle("");
      setMessage("");
      queryClient.invalidateQueries({ queryKey: ["admin-notifications"] });
    },
    onError: () => toast.error("Erro ao enviar comunicado"),
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Notificações e Comunicados</h1>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Send className="h-5 w-5" /> Novo Comunicado
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Input placeholder="Título do comunicado" value={title} onChange={(e) => setTitle(e.target.value)} />
          <Textarea placeholder="Mensagem..." value={message} onChange={(e) => setMessage(e.target.value)} rows={4} />
          <div className="flex items-center gap-4">
            <Select value={target} onValueChange={setTarget}>
              <SelectTrigger className="w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os usuários</SelectItem>
                <SelectItem value="prestadores">Apenas prestadores</SelectItem>
              </SelectContent>
            </Select>
            <Button onClick={() => createMutation.mutate()} disabled={!title || !message || createMutation.isPending}>
              {createMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Send className="h-4 w-4 mr-1" />}
              Enviar
            </Button>
          </div>
        </CardContent>
      </Card>

      <h2 className="text-lg font-semibold">Comunicados Enviados</h2>
      {isLoading ? (
        <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
      ) : (
        <div className="space-y-3">
          {!notifications?.length && <p className="text-muted-foreground text-center py-8">Nenhum comunicado enviado</p>}
          {notifications?.map((n) => (
            <Card key={n.id}>
              <CardContent className="pt-4">
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Bell className="h-4 w-4 text-primary" />
                      <span className="font-semibold">{n.title}</span>
                      <Badge variant="outline" className="text-xs">
                        {n.target === "all" ? "Todos" : "Prestadores"}
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">{n.message}</p>
                  </div>
                  <span className="text-xs text-muted-foreground whitespace-nowrap">
                    {format(new Date(n.created_at), "dd/MM/yyyy HH:mm", { locale: ptBR })}
                  </span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
