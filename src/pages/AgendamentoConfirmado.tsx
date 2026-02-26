import { useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatCurrency } from "@/utils/dateUtils";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { motion } from "framer-motion";
import { CheckCircle2, MessageCircle, CalendarPlus } from "lucide-react";

export default function AgendamentoConfirmado() {
  const { state } = useLocation();
  const navigate = useNavigate();

  if (!state?.servico) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background p-6 text-center gap-4">
        <p className="text-muted-foreground">Nenhum agendamento encontrado.</p>
        <Button variant="outline" onClick={() => navigate("/")}>Voltar ao início</Button>
      </div>
    );
  }

  const { servico, profissional, dataHora, valorFinal, desconto, prestadorInfo } = state;
  const corPrimaria = prestadorInfo?.cor_primaria || "#3b82f6";
  const whatsapp = prestadorInfo?.whatsapp;
  const prestadorId = prestadorInfo?.id;

  const dataFormatada = format(parseISO(dataHora), "dd 'de' MMMM 'às' HH:mm", { locale: ptBR });

  const whatsappUrl = whatsapp
    ? `https://wa.me/${whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(
        `Olá! Acabei de agendar ${servico.nome} para ${dataFormatada}. Obrigado!`
      )}`
    : null;

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6">
      <motion.div
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ type: "spring", stiffness: 200, damping: 15 }}
        className="mb-6"
      >
        <CheckCircle2 className="h-20 w-20" style={{ color: corPrimaria }} />
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="w-full max-w-md space-y-4 text-center"
      >
        <h1 className="text-2xl font-bold text-foreground">Agendamento Confirmado!</h1>
        <p className="text-muted-foreground">Seu horário foi reservado com sucesso.</p>

        <Card>
          <CardContent className="p-5 space-y-3 text-sm text-left">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Serviço</span>
              <span className="font-medium text-foreground">{servico.nome}</span>
            </div>
            {profissional && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Profissional</span>
                <span className="font-medium text-foreground">{profissional.nome}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-muted-foreground">Data/Hora</span>
              <span className="font-medium text-foreground">{dataFormatada}</span>
            </div>
            {desconto > 0 && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Desconto</span>
                <span className="font-medium text-destructive">-{formatCurrency(desconto)}</span>
              </div>
            )}
            <div className="border-t pt-2 flex justify-between">
              <span className="font-semibold text-foreground">Valor</span>
              <span className="font-bold" style={{ color: corPrimaria }}>{formatCurrency(valorFinal)}</span>
            </div>
          </CardContent>
        </Card>

        <div className="flex flex-col gap-2">
          {whatsappUrl && (
            <Button asChild className="w-full" style={{ backgroundColor: "#25D366" }}>
              <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
                <MessageCircle className="h-4 w-4 mr-2" /> Enviar mensagem no WhatsApp
              </a>
            </Button>
          )}
          <Button
            variant="outline"
            className="w-full"
            onClick={() => navigate(`/agendamento-publico?prestador=${prestadorId}`)}
          >
            <CalendarPlus className="h-4 w-4 mr-2" /> Agendar outro serviço
          </Button>
        </div>
      </motion.div>
    </div>
  );
}
