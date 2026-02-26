import { useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatCurrency } from "@/utils/dateUtils";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { motion } from "framer-motion";
import { CheckCircle2, CalendarPlus } from "lucide-react";

const WhatsAppIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
  </svg>
);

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
            <Button asChild className="w-full text-white" style={{ backgroundColor: "#25D366" }}>
              <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
                <WhatsAppIcon className="h-5 w-5 mr-2" /> Confirmar Agendamento no WhatsApp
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
