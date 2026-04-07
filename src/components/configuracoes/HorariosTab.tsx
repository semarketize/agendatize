import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { getWeekDayName } from "@/utils/dateUtils";
import { Save, Loader2, User } from "lucide-react";

interface DayConfig {
  id?: string;
  dia_semana: number;
  ativo: boolean;
  horario_inicio: string;
  horario_fim: string;
  intervalo_inicio: string;
  intervalo_fim: string;
  tempo_buffer: number;
  tem_intervalo: boolean;
}

const defaultDay = (dia: number): DayConfig => ({
  dia_semana: dia,
  ativo: dia >= 1 && dia <= 5,
  horario_inicio: "08:00",
  horario_fim: "18:00",
  intervalo_inicio: "12:00",
  intervalo_fim: "13:00",
  tempo_buffer: 15,
  tem_intervalo: true,
});

interface Profissional {
  id: string;
  nome: string;
}

export default function HorariosTab() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [days, setDays] = useState<DayConfig[]>(Array.from({ length: 7 }, (_, i) => defaultDay(i)));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profissionais, setProfissionais] = useState<Profissional[]>([]);
  const [selectedProfId, setSelectedProfId] = useState<string | null>(null);

  // Load profissionais
  useEffect(() => {
    if (!user) return;
    supabase
      .from("profissionais")
      .select("id, nome")
      .eq("owner_id", user.id)
      .eq("ativo", true)
      .then(({ data }) => setProfissionais(data || []));
  }, [user]);

  // Load horários for selected context
  useEffect(() => {
    if (!user) { setLoading(false); return; }
    setLoading(true);

    const query = supabase
      .from("configuracao_horario")
      .select("*")
      .eq("prestador_id", user.id);

    if (selectedProfId) {
      query.eq("profissional_id", selectedProfId);
    } else {
      query.is("profissional_id", null);
    }

    query.then(async ({ data }) => {
      if (data && data.length > 0) {
        setDays(
          Array.from({ length: 7 }, (_, i) => defaultDay(i)).map((d) => {
            const found = data.find((r) => r.dia_semana === d.dia_semana);
            if (!found) return d;
            return {
              ...d,
              id: found.id,
              ativo: found.ativo ?? false,
              horario_inicio: found.horario_inicio,
              horario_fim: found.horario_fim,
              intervalo_inicio: found.intervalo_inicio ?? "12:00",
              intervalo_fim: found.intervalo_fim ?? "13:00",
              tempo_buffer: found.tempo_buffer ?? 15,
              tem_intervalo: !!(found.intervalo_inicio && found.intervalo_fim),
            };
          })
        );
      } else if (!selectedProfId) {
        // Auto-create default schedule for prestador
        const defaults = Array.from({ length: 7 }, (_, i) => ({
          prestador_id: user.id,
          dia_semana: i,
          ativo: i >= 1 && i <= 5,
          horario_inicio: "08:00",
          horario_fim: "18:00",
          intervalo_inicio: "12:00",
          intervalo_fim: "13:00",
          tempo_buffer: 15,
          profissional_id: null,
        }));
        const { data: inserted } = await supabase
          .from("configuracao_horario")
          .insert(defaults)
          .select();
        if (inserted) {
          setDays((prev) =>
            prev.map((d) => {
              const found = inserted.find((r) => r.dia_semana === d.dia_semana);
              return found ? { ...d, id: found.id } : d;
            })
          );
        }
      } else {
        // No custom schedule for this professional - show defaults
        setDays(Array.from({ length: 7 }, (_, i) => defaultDay(i)));
      }
      setLoading(false);
    });
  }, [user, selectedProfId]);

  const update = (idx: number, partial: Partial<DayConfig>) =>
    setDays((d) => d.map((item, i) => (i === idx ? { ...item, ...partial } : item)));

  const saveAll = async () => {
    if (!user) return;
    setSaving(true);
    try {
      await Promise.all(
        days.map((d) => {
          const payload = {
            prestador_id: user.id,
            dia_semana: d.dia_semana,
            ativo: d.ativo,
            horario_inicio: d.horario_inicio,
            horario_fim: d.horario_fim,
            intervalo_inicio: d.tem_intervalo ? d.intervalo_inicio : null,
            intervalo_fim: d.tem_intervalo ? d.intervalo_fim : null,
            tempo_buffer: d.tempo_buffer,
            profissional_id: selectedProfId || null,
          };
          if (d.id) {
            return supabase.from("configuracao_horario").update(payload).eq("id", d.id);
          }
          return supabase.from("configuracao_horario").insert(payload).select().single().then(({ data }) => {
            if (data) update(d.dia_semana, { id: data.id });
          });
        })
      );
      toast({ title: "Horários salvos com sucesso!" });
    } catch {
      toast({ title: "Erro ao salvar horários", variant: "destructive" });
    }
    setSaving(false);
  };

  if (loading) return <div className="flex justify-center p-12"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>;

  return (
    <div className="space-y-4">
      {/* Professional selector */}
      {profissionais.length > 0 && (
        <Card className="border-0 shadow-md">
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center gap-3">
              <User className="h-4 w-4 text-muted-foreground" />
              <Label className="text-sm font-medium">Configurar horários de:</Label>
              <Select value={selectedProfId || "geral"} onValueChange={(v) => setSelectedProfId(v === "geral" ? null : v)}>
                <SelectTrigger className="w-[220px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="geral">📋 Horário Padrão (Geral)</SelectItem>
                  {profissionais.map((p) => (
                    <SelectItem key={p.id} value={p.id}>👤 {p.nome}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {selectedProfId && (
              <p className="text-xs text-muted-foreground mt-2 ml-7">
                Horários personalizados para este profissional. Se não configurado, usará o horário padrão.
              </p>
            )}
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {days.map((d, idx) => (
          <Card key={d.dia_semana} className={`border-0 shadow-md transition-colors ${d.ativo ? "bg-primary/5 border-l-4 border-l-primary" : "bg-muted/30"}`}>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">{getWeekDayName(d.dia_semana)}</CardTitle>
                <Switch checked={d.ativo} onCheckedChange={(v) => update(idx, { ativo: v })} />
              </div>
            </CardHeader>
            {d.ativo && (
              <CardContent className="space-y-3 pt-0">
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label className="text-xs">Início</Label>
                    <Input type="time" value={d.horario_inicio} onChange={(e) => update(idx, { horario_inicio: e.target.value })} className="h-8 text-sm" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Fim</Label>
                    <Input type="time" value={d.horario_fim} onChange={(e) => update(idx, { horario_fim: e.target.value })} className="h-8 text-sm" />
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Checkbox checked={d.tem_intervalo} onCheckedChange={(v) => update(idx, { tem_intervalo: !!v })} id={`int-${idx}`} />
                  <Label htmlFor={`int-${idx}`} className="text-xs">Tem intervalo</Label>
                </div>
                {d.tem_intervalo && (
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label className="text-xs">Int. Início</Label>
                      <Input type="time" value={d.intervalo_inicio} onChange={(e) => update(idx, { intervalo_inicio: e.target.value })} className="h-8 text-sm" />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Int. Fim</Label>
                      <Input type="time" value={d.intervalo_fim} onChange={(e) => update(idx, { intervalo_fim: e.target.value })} className="h-8 text-sm" />
                    </div>
                  </div>
                )}
                <div className="space-y-1">
                  <Label className="text-xs">Buffer (min)</Label>
                  <Input type="number" value={d.tempo_buffer} onChange={(e) => update(idx, { tempo_buffer: Number(e.target.value) })} className="h-8 text-sm" min={0} max={60} />
                </div>
              </CardContent>
            )}
          </Card>
        ))}
      </div>
      <Button onClick={saveAll} disabled={saving}>
        {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
        Salvar Todos
      </Button>
    </div>
  );
}
