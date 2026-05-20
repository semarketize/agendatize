import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/utils/dateUtils";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Loader2, Star, CheckCircle2, Scissors, Clock } from "lucide-react";
import { motion } from "framer-motion";

export default function Avaliar() {
  const { token } = useParams();
  const [loading, setLoading] = useState(true);
  const [agendamento, setAgendamento] = useState<any>(null);
  const [servico, setServico] = useState<any>(null);
  const [profissionalNome, setProfissionalNome] = useState<string | null>(null);
  const [nota, setNota] = useState(0);
  const [hoverNota, setHoverNota] = useState(0);
  const [comentario, setComentario] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [alreadyReviewed, setAlreadyReviewed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [corPrimaria, setCorPrimaria] = useState("#3b82f6");
  const [corFundo, setCorFundo] = useState("#f8fafc");

  useEffect(() => {
    if (!token) return;
    (async () => {
      // Use secure RPC to look up by eval token
      const { data: agArr } = await (supabase.rpc as any)("get_agendamento_by_eval_token", {
        p_token: token,
      });

      const ag = agArr?.[0];
      if (!ag) {
        setError("Agendamento não encontrado ou link já utilizado.");
        setLoading(false);
        return;
      }

      setAgendamento(ag);

      // Check if already reviewed
      // Use RPC that doesn't expose tokens
      const { data: existingReviews } = await supabase.rpc("get_public_avaliacoes" as any, { p_prestador_id: ag.prestador_id });
      const alreadyExists = (existingReviews as any[] || []).some((r: any) => r.agendamento_id === ag.id);

      if (alreadyExists) {
        setAlreadyReviewed(true);
        setLoading(false);
        return;
      }

      const [svcRes, profRes, profileRes] = await Promise.all([
        (supabase.rpc as any)("get_public_servico_info", { p_servico_id: ag.servico_id }),
        ag.profissional_id ? supabase.from("profissionais").select("nome").eq("id", ag.profissional_id).maybeSingle() : Promise.resolve({ data: null }),
        supabase.from("profiles").select("cor_primaria, cor_fundo").eq("id", ag.prestador_id).maybeSingle(),
      ]);

      const svcRow = Array.isArray(svcRes.data) ? svcRes.data[0] : svcRes.data;
      setServico(svcRow || null);
      setProfissionalNome(profRes.data?.nome || null);
      setCorPrimaria(profileRes.data?.cor_primaria || "#3b82f6");
      setCorFundo(profileRes.data?.cor_fundo || "#f8fafc");
      setLoading(false);
    })();
  }, [token]);

  const handleSubmit = async () => {
    if (!nota || !agendamento || !token) return;
    setSubmitting(true);
    
    // Use secure RPC that validates token before inserting
    const { error: err } = await (supabase.rpc as any)("submit_review", {
      p_token: token,
      p_nota: nota,
      p_comentario: comentario.trim() || null,
    });

    if (err) {
      if (err.message?.includes("already submitted")) {
        setAlreadyReviewed(true);
      } else {
        setError("Erro ao enviar avaliação.");
      }
    } else {
      setSubmitted(true);
    }
    setSubmitting(false);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: corFundo }}>
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background p-6 text-center gap-4">
        <p className="text-lg text-foreground">{error}</p>
      </div>
    );
  }

  if (alreadyReviewed) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center gap-4" style={{ backgroundColor: corFundo }}>
        <CheckCircle2 className="h-12 w-12" style={{ color: corPrimaria }} />
        <p className="text-lg font-medium text-foreground">Você já avaliou este atendimento. Obrigado!</p>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center gap-4" style={{ backgroundColor: corFundo }}>
        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring" }}>
          <CheckCircle2 className="h-16 w-16" style={{ color: corPrimaria }} />
        </motion.div>
        <h1 className="text-2xl font-bold text-foreground">Obrigado pela sua avaliação!</h1>
        <p className="text-muted-foreground">Sua opinião ajuda a melhorar nossos serviços.</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6" style={{ backgroundColor: corFundo }}>
      <Card className="w-full max-w-md border-0 shadow-xl">
        <CardHeader className="text-center">
          <CardTitle>Avalie seu atendimento</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          {servico && (
            <div className="space-y-2 text-sm">
              <div className="flex items-center gap-2">
                <Scissors className="h-4 w-4 text-muted-foreground" />
                <span className="font-medium">{servico.nome}</span>
              </div>
              {profissionalNome && (
                <div className="flex items-center gap-2">
                  <Star className="h-4 w-4 text-muted-foreground" />
                  <span>{profissionalNome}</span>
                </div>
              )}
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-muted-foreground" />
                <span>{format(parseISO(agendamento.data_hora), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}</span>
              </div>
            </div>
          )}

          <div className="text-center space-y-2">
            <p className="text-sm font-medium text-foreground">Qual sua nota?</p>
            <div className="flex justify-center gap-1">
              {[1, 2, 3, 4, 5].map((i) => (
                <button
                  key={i}
                  onMouseEnter={() => setHoverNota(i)}
                  onMouseLeave={() => setHoverNota(0)}
                  onClick={() => setNota(i)}
                  className="transition-transform hover:scale-110"
                >
                    <Star
                      className={`h-10 w-10 transition-colors ${
                        i <= (hoverNota || nota)
                          ? "fill-yellow-400 text-yellow-400"
                          : "text-muted-foreground/30"
                      }`}
                    />
                </button>
              ))}
            </div>
            {nota > 0 && (
              <p className="text-xs text-muted-foreground">
                {nota === 1 ? "Ruim" : nota === 2 ? "Regular" : nota === 3 ? "Bom" : nota === 4 ? "Muito bom" : "Excelente!"}
              </p>
            )}
          </div>

          <div>
            <Textarea
              value={comentario}
              onChange={(e) => setComentario(e.target.value)}
              placeholder="Deixe um comentário (opcional)..."
              rows={3}
              maxLength={500}
            />
          </div>

          <Button
            className="w-full"
            disabled={!nota || submitting}
            onClick={handleSubmit}
            style={{ backgroundColor: corPrimaria }}
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Star className="h-4 w-4 mr-2" />}
            Enviar Avaliação
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
