import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { CheckCircle2, XCircle, RefreshCw, Loader2, Package, Users, Clock, Store } from "lucide-react";

interface DiagData {
  servicos: number;
  profissionais: number;
  diasHorario: number;
  lojaPublicada: boolean;
}

export default function DiagnosticoTab() {
  const { user } = useAuth();
  const [data, setData] = useState<DiagData>({ servicos: 0, profissionais: 0, diasHorario: 0, lojaPublicada: false });
  const [loading, setLoading] = useState(true);

  const load = async () => {
    if (!user) { setLoading(false); return; }
    setLoading(true);
    const [s, p, h, l] = await Promise.all([
      supabase.from("servicos").select("id", { count: "exact", head: true }).eq("prestador_id", user.id).eq("ativo", true),
      supabase.from("profissionais").select("id", { count: "exact", head: true }).eq("owner_id", user.id).eq("ativo", true),
      supabase.from("configuracao_horario").select("id", { count: "exact", head: true }).eq("prestador_id", user.id).is("profissional_id", null).eq("ativo", true),
      supabase.from("loja_publica").select("ativa").eq("prestador_id", user.id).maybeSingle(),
    ]);
    setData({
      servicos: s.count ?? 0,
      profissionais: p.count ?? 0,
      diasHorario: h.count ?? 0,
      lojaPublicada: l.data?.ativa ?? false,
    });
    setLoading(false);
  };

  useEffect(() => { load(); }, [user]);

  const checks = [
    { label: "Serviços cadastrados", ok: data.servicos > 0 },
    { label: "Profissionais cadastrados", ok: data.profissionais > 0 },
    { label: "Horários configurados", ok: data.diasHorario > 0 },
    { label: "Loja publicada", ok: data.lojaPublicada },
  ];

  const metrics = [
    { icon: Package, label: "Serviços Ativos", value: data.servicos },
    { icon: Users, label: "Profissionais Ativos", value: data.profissionais },
    { icon: Clock, label: "Dias com Horário", value: data.diasHorario },
    { icon: Store, label: "Loja Pública", value: data.lojaPublicada ? "Ativa" : "Inativa" },
  ];

  if (loading) return <div className="flex justify-center p-12"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {metrics.map((m) => (
          <Card key={m.label} className="border-0 shadow-md">
            <CardContent className="pt-6 text-center">
              <m.icon className="h-8 w-8 mx-auto mb-2 text-primary" />
              <p className="text-2xl font-bold">{m.value}</p>
              <p className="text-xs text-muted-foreground">{m.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="border-0 shadow-lg">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Checklist de Configuração</CardTitle>
          <Button variant="outline" size="sm" onClick={load}><RefreshCw className="h-4 w-4 mr-1" /> Atualizar</Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {checks.map((c) => (
            <div key={c.label} className="flex items-center gap-3">
              {c.ok ? <CheckCircle2 className="h-5 w-5 text-primary" /> : <XCircle className="h-5 w-5 text-destructive" />}
              <span className={c.ok ? "text-foreground" : "text-muted-foreground"}>{c.label}</span>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
