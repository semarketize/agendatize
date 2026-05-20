import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/utils/dateUtils";
import { format, parseISO, differenceInHours } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Loader2, XCircle, CalendarClock, AlertTriangle, CheckCircle2, Clock, Scissors, User } from "lucide-react";
import { motion } from "framer-motion";

const POLITICA_HORAS: Record<string, number> = {
  "2h": 2, "6h": 6, "12h": 12, "24h": 24, "48h": 48,
};

export default function CancelarAgendamento() {
  const { token } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [agendamento, setAgendamento] = useState<any>(null);
  const [servico, setServico] = useState<any>(null);
  const [profissional, setProfissional] = useState<any>(null);
  const [politica, setPolitica] = useState("24h");
  const [slug, setSlug] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelled, setCancelled] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [corPrimaria, setCorPrimaria] = useState("#3b82f6");
  const [corSecundaria, setCorSecundaria] = useState("#6366f1");
  const [corFundo, setCorFundo] = useState("#f8fafc");

  useEffect(() => {
    if (!token) return;
    (async () => {
      // Use secure RPC to look up by cancel token
      const { data: agArr } = await (supabase.rpc as any)("get_agendamento_by_cancel_token", {
        p_token: token,
      });

      const ag = agArr?.[0];
      if (!ag) {
        setError("Agendamento não encontrado ou link inválido.");
        setLoading(false);
        return;
      }

      setAgendamento(ag);

      // Load service, professional, policy and slug in parallel
      const [svcRes, profRes, profileRes, lojaRes] = await Promise.all([
        (supabase.rpc as any)("get_public_servico_info", { p_servico_id: ag.servico_id }),
        ag.profissional_id ? supabase.from("profissionais").select("nome").eq("id", ag.profissional_id).maybeSingle() : Promise.resolve({ data: null }),
        supabase.from("profiles").select("politica_cancelamento, cor_primaria, cor_secundaria, cor_fundo").eq("id", ag.prestador_id).maybeSingle(),
        supabase.from("loja_publica").select("slug").eq("prestador_id", ag.prestador_id).maybeSingle(),
      ]);

      const svcRow = Array.isArray(svcRes.data) ? svcRes.data[0] : svcRes.data;
      setServico(svcRow || null);
      setProfissional(profRes.data);
      setPolitica(profileRes.data?.politica_cancelamento || "24h");
      setCorPrimaria(profileRes.data?.cor_primaria || "#3b82f6");
      setCorSecundaria(profileRes.data?.cor_secundaria || "#6366f1");
      setCorFundo(profileRes.data?.cor_fundo || "#f8fafc");
      setSlug(lojaRes.data?.slug || null);
      setLoading(false);
    })();
  }, [token]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: corFundo }}>
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error || !agendamento) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background p-6 text-center gap-4">
        <XCircle className="h-12 w-12 text-destructive" />
        <p className="text-lg font-medium text-foreground">{error || "Agendamento não encontrado."}</p>
        <Button variant="outline" onClick={() => navigate("/")}>Voltar ao início</Button>
      </div>
    );
  }

  const dataHora = parseISO(agendamento.data_hora);
  const horasAte = differenceInHours(dataHora, new Date());
  const horasMinimas = POLITICA_HORAS[politica] || 24;
  const dentroDosPrazos = horasAte >= horasMinimas;
  const jaPassou = dataHora < new Date();
  const jaCancelado = agendamento.status === "cancelado";
  const jaRealizado = agendamento.status === "realizado";

  const handleCancelar = async () => {
    setCancelling(true);
    const { error: err } = await (supabase.rpc as any)("cancel_by_token", {
      p_token: token!,
    });

    if (err) {
      setError("Erro ao cancelar. Tente novamente.");
    } else {
      setCancelled(true);
    }
    setCancelling(false);
  };

  const handleReagendar = () => {
    const url = slug
      ? `/agendamento/${slug}?reagendar=${agendamento.id}`
      : `/agendamento-publico?prestador=${agendamento.prestador_id}&reagendar=${agendamento.id}`;
    navigate(url);
  };

  if (cancelled) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center gap-4" style={{ backgroundColor: corFundo }}>
        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring" }}>
          <CheckCircle2 className="h-16 w-16" style={{ color: corPrimaria }} />
        </motion.div>
        <h1 className="text-2xl font-bold text-foreground">Agendamento Cancelado</h1>
        <p className="text-muted-foreground">Seu agendamento foi cancelado com sucesso.</p>
        <Button onClick={handleReagendar} className="mt-2" style={{ backgroundColor: corPrimaria }}>
          <CalendarClock className="h-4 w-4 mr-2" /> Reagendar
        </Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6" style={{ backgroundColor: corFundo }}>
      <Card className="w-full max-w-md border-0 shadow-xl">
        <CardHeader className="text-center space-y-2">
          <CardTitle className="text-xl">Gerenciar Agendamento</CardTitle>
          {jaCancelado && <Badge variant="destructive">Cancelado</Badge>}
          {jaRealizado && <Badge style={{ backgroundColor: corPrimaria, color: "#fff" }}>Realizado</Badge>}
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Details */}
          <div className="space-y-3">
            {servico && (
              <div className="flex items-center gap-3">
                <Scissors className="h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-sm font-medium">{servico.nome}</p>
                  <p className="text-xs text-muted-foreground">{servico.duracao}min • {formatCurrency(servico.preco)}</p>
                </div>
              </div>
            )}
            {profissional && (
              <div className="flex items-center gap-3">
                <User className="h-4 w-4 text-muted-foreground" />
                <p className="text-sm font-medium">{profissional.nome}</p>
              </div>
            )}
            <div className="flex items-center gap-3">
              <Clock className="h-4 w-4 text-muted-foreground" />
              <p className="text-sm font-medium">
                {format(dataHora, "dd 'de' MMMM 'às' HH:mm", { locale: ptBR })}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <User className="h-4 w-4 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium">{agendamento.cliente_nome}</p>
                <p className="text-xs text-muted-foreground">{agendamento.cliente_telefone}</p>
              </div>
            </div>
          </div>

          {/* Actions */}
          {jaCancelado || jaRealizado || jaPassou ? (
            <div className="rounded-lg bg-muted p-4 text-center text-sm text-muted-foreground">
              {jaCancelado ? "Este agendamento já foi cancelado." :
               jaRealizado ? "Este agendamento já foi realizado." :
               "Este agendamento já passou."}
            </div>
          ) : !dentroDosPrazos ? (
            <div className="rounded-lg border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 mt-0.5 flex-shrink-0" />
              <div>
                <p className="font-medium">Prazo de cancelamento expirado</p>
                <p className="text-xs mt-1">A política de cancelamento exige pelo menos {politica} de antecedência. Entre em contato diretamente com o estabelecimento.</p>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground text-center">
                Cancelamento permitido até {politica} antes do horário agendado.
              </p>
              <div className="grid grid-cols-2 gap-3">
                <Button variant="destructive" onClick={handleCancelar} disabled={cancelling}>
                  {cancelling ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <XCircle className="h-4 w-4 mr-2" />}
                  Cancelar
                </Button>
                <Button variant="outline" onClick={handleReagendar}>
                  <CalendarClock className="h-4 w-4 mr-2" /> Reagendar
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
