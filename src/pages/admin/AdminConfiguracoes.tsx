import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Loader2, Save, Settings } from "lucide-react";
import { toast } from "sonner";
import { useState, useEffect } from "react";

export default function AdminConfiguracoes() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data: settings, isLoading } = useQuery({
    queryKey: ["platform-settings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("platform_settings").select("*");
      if (error) throw error;
      const map: Record<string, unknown> = {};
      (data || []).forEach((s) => map[s.key] = (s.value as Record<string, unknown>)?.valor);
      return map;
    },
  });

  const [taxa, setTaxa] = useState("");
  const [limite, setLimite] = useState("");
  const [manutencao, setManutencao] = useState(false);
  const [termos, setTermos] = useState("");

  useEffect(() => {
    if (settings) {
      setTaxa(String(settings.taxa_plataforma ?? 0));
      setLimite(String(settings.limite_agendamentos ?? 100));
      setManutencao(!!settings.manutencao_ativa);
      setTermos(String(settings.termos_de_uso ?? ""));
    }
  }, [settings]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const updates = [
        { key: "taxa_plataforma", value: { valor: Number(taxa) || 0 } },
        { key: "limite_agendamentos", value: { valor: Number(limite) || 100 } },
        { key: "manutencao_ativa", value: { valor: manutencao } },
        { key: "termos_de_uso", value: { valor: termos } },
      ];
      for (const u of updates) {
        const { error } = await supabase
          .from("platform_settings")
          .update({ value: u.value as any, updated_at: new Date().toISOString(), updated_by: user!.id })
          .eq("key", u.key);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast.success("Configurações salvas!");
      queryClient.invalidateQueries({ queryKey: ["platform-settings"] });
    },
    onError: () => toast.error("Erro ao salvar configurações"),
  });

  if (isLoading) {
    return <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>;
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Configurações da Plataforma</h1>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Settings className="h-5 w-5" /> Configurações Gerais
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <Label>Taxa da Plataforma (%)</Label>
              <Input type="number" min="0" max="100" value={taxa} onChange={(e) => setTaxa(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Limite de Agendamentos por Prestador</Label>
              <Input type="number" min="1" value={limite} onChange={(e) => setLimite(e.target.value)} />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Switch checked={manutencao} onCheckedChange={setManutencao} />
            <Label>Modo Manutenção Ativo</Label>
          </div>

          <div className="space-y-2">
            <Label>Termos de Uso</Label>
            <Textarea value={termos} onChange={(e) => setTermos(e.target.value)} rows={6} placeholder="Digite os termos de uso da plataforma..." />
          </div>

          <Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
            {saveMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Save className="h-4 w-4 mr-1" />}
            Salvar Configurações
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
