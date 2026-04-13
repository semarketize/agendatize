import { useLocation, useNavigate } from "react-router-dom";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/utils/dateUtils";
import { format, parseISO, addMinutes } from "date-fns";
import { ptBR } from "date-fns/locale";
import { motion } from "framer-motion";
import { CheckCircle2, CalendarPlus, Calendar, Scissors, User, Clock, Percent, Wallet, XCircle, Star, Link2 } from "lucide-react";

const WhatsAppIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
  </svg>
);

function ConfettiCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const colors = ["#f43f5e", "#8b5cf6", "#3b82f6", "#10b981", "#f59e0b", "#ec4899", "#06b6d4"];
    const particles: {
      x: number; y: number; w: number; h: number;
      color: string; vx: number; vy: number; rot: number; vr: number;
      opacity: number;
    }[] = [];

    for (let i = 0; i < 120; i++) {
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height * -1 - 20,
        w: Math.random() * 8 + 4,
        h: Math.random() * 4 + 2,
        color: colors[Math.floor(Math.random() * colors.length)],
        vx: (Math.random() - 0.5) * 4,
        vy: Math.random() * 3 + 2,
        rot: Math.random() * 360,
        vr: (Math.random() - 0.5) * 10,
        opacity: 1,
      });
    }

    let frame = 0;
    const maxFrames = 180;

    const animate = () => {
      frame++;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      for (const p of particles) {
        p.x += p.vx;
        p.vy += 0.05;
        p.y += p.vy;
        p.rot += p.vr;
        if (frame > maxFrames - 60) {
          p.opacity = Math.max(0, p.opacity - 0.02);
        }

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rot * Math.PI) / 180);
        ctx.globalAlpha = p.opacity;
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }

      if (frame < maxFrames) {
        requestAnimationFrame(animate);
      }
    };

    animate();

    const handleResize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 pointer-events-none z-50"
      style={{ width: "100vw", height: "100vh" }}
    />
  );
}

function formatGCalDate(date: Date) {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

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

  const { servico, profissional, dataHora, valorFinal, desconto, prestadorInfo, tokenCancelamento, tokenAvaliacao, lojaSlug: stateLojaSlug } = state;
  const corPrimaria = prestadorInfo?.cor_primaria || "#3b82f6";
  const corSecundaria = prestadorInfo?.cor_secundaria || "#6366f1";
  const corFundo = prestadorInfo?.cor_fundo || "#f8fafc";
  const whatsapp = prestadorInfo?.whatsapp;
  const prestadorId = prestadorInfo?.id;
  const nomeNegocio = prestadorInfo?.nome_negocio || "";
  const cancelUrl = tokenCancelamento ? `${window.location.origin}/cancelar/${tokenCancelamento}` : null;
  const avaliarUrl = tokenAvaliacao ? `${window.location.origin}/avaliar/${tokenAvaliacao}` : null;

  const dataInicio = parseISO(dataHora);
  const dataFim = addMinutes(dataInicio, servico.duracao || 60);
  const dataFormatada = format(dataInicio, "dd 'de' MMMM 'às' HH:mm", { locale: ptBR });

  const detalhes = [
    profissional ? `Profissional: ${profissional.nome}` : "",
    `Valor: ${formatCurrency(valorFinal)}`,
  ].filter(Boolean).join("\n");

  const googleCalendarUrl = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(servico.nome)}&dates=${formatGCalDate(dataInicio)}/${formatGCalDate(dataFim)}&details=${encodeURIComponent(detalhes)}&location=${encodeURIComponent(nomeNegocio)}`;

  const whatsappUrl = whatsapp
    ? `https://wa.me/${whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(
        `Olá! Acabei de agendar ${servico.nome} para ${dataFormatada}. Obrigado!`
      )}`
    : null;

  const summaryRows = [
    { icon: Scissors, label: "Serviço", value: servico.nome },
    profissional ? { icon: User, label: "Profissional", value: profissional.nome } : null,
    { icon: Clock, label: "Data/Hora", value: dataFormatada },
    desconto > 0 ? { icon: Percent, label: "Desconto", value: `-${formatCurrency(desconto)}`, destructive: true } : null,
    { icon: Wallet, label: "Valor", value: formatCurrency(valorFinal), highlight: true },
  ].filter(Boolean) as { icon: any; label: string; value: string; destructive?: boolean; highlight?: boolean }[];

  return (
    <div className="min-h-screen booking-bg-pattern flex flex-col items-center justify-center p-4" style={{ backgroundColor: corFundo }}>
      <ConfettiCanvas />

      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 150, damping: 20, delay: 0.1 }}
        className="w-full max-w-md rounded-2xl shadow-lg p-6 space-y-5"
        style={{ backgroundColor: "#fff" }}
      >
        {/* Nome do negócio */}
        {nomeNegocio && (
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.15 }}
            className="text-center text-xs font-medium tracking-wide uppercase text-muted-foreground"
          >
            {nomeNegocio}
          </motion.p>
        )}

        {/* Badge + Check icon */}
        <div className="flex flex-col items-center gap-3">
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
            <Badge className="animate-pulse-ring text-xs px-3 py-1" style={{ backgroundColor: corPrimaria, color: "#fff", border: "none" }}>
              ✓ Confirmado
            </Badge>
          </motion.div>

          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", stiffness: 200, damping: 15, delay: 0.3 }}
          >
            <div
              className="rounded-full p-3"
              style={{
                background: `linear-gradient(135deg, ${corPrimaria}, ${corPrimaria}dd)`,
                boxShadow: `0 0 30px ${corPrimaria}30`,
              }}
            >
              <CheckCircle2 className="h-10 w-10 text-white" />
            </div>
          </motion.div>
        </div>

        {/* Title */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="text-center"
        >
          <h1 className="text-xl font-bold text-foreground">Agendamento Confirmado!</h1>
          <p className="text-muted-foreground mt-1 text-sm">Seu horário foi reservado com sucesso.</p>
        </motion.div>

        {/* Summary rows */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
          className="rounded-xl p-4 space-y-0"
          style={{ backgroundColor: corFundo, border: `1px solid ${corSecundaria}20` }}
        >
          {summaryRows.map((row, i) => {
            const Icon = row.icon;
            const isLast = row.highlight;
            return (
              <motion.div
                key={row.label}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.55 + i * 0.07 }}
                className={`flex items-center justify-between py-2.5 ${!isLast && i < summaryRows.length - 1 ? "border-b border-border/40" : ""} ${isLast ? "pt-2.5 mt-1" : ""}`}
              >
                <div className="flex items-center gap-2 text-muted-foreground text-sm">
                  <Icon className="h-4 w-4" style={isLast ? { color: corPrimaria } : { color: corSecundaria }} />
                  <span>{row.label}</span>
                </div>
                <span
                  className={`font-medium text-sm ${row.destructive ? "text-destructive" : ""}`}
                  style={isLast ? { color: corPrimaria, fontWeight: 700, fontSize: "1rem" } : undefined}
                >
                  {row.value}
                </span>
              </motion.div>
            );
          })}
        </motion.div>

        {/* Separator */}
        <div className="border-t border-border/40" />

        {/* Buttons */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.8 }}
          className="space-y-2"
        >
          <Button
            className="w-full hover:scale-[1.02] transition-transform"
            style={{ backgroundColor: corPrimaria }}
            onClick={() => navigate(stateLojaSlug ? `/agendamento/${stateLojaSlug}` : `/agendamento-publico?prestador=${prestadorId}`)}
          >
            <CalendarPlus className="h-4 w-4 mr-2" /> Agendar outro serviço
          </Button>

          <div className="grid grid-cols-2 gap-2">
            <Button asChild variant="outline" size="sm" className="w-full text-xs">
              <a href={googleCalendarUrl} target="_blank" rel="noopener noreferrer">
                <Calendar className="h-3.5 w-3.5 mr-1.5" /> Calendário
              </a>
            </Button>

            {whatsappUrl ? (
              <Button asChild size="sm" className="w-full text-white text-xs" style={{ backgroundColor: "#25D366" }}>
                <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
                  <WhatsAppIcon className="h-4 w-4 mr-1.5" /> WhatsApp
                </a>
              </Button>
            ) : (
              <div />
            )}
          </div>

          {cancelUrl && (
            <Button asChild variant="ghost" size="sm" className="w-full text-xs text-muted-foreground">
              <a href={cancelUrl}>
                <XCircle className="h-3.5 w-3.5 mr-1.5" /> Cancelar ou Reagendar
              </a>
            </Button>
          )}

          {avaliarUrl && (
            <p className="text-xs text-center text-muted-foreground pt-1">
              <Star className="h-3 w-3 inline mr-1" />
              Após o atendimento, <a href={avaliarUrl} className="underline font-medium" style={{ color: corPrimaria }}>avalie aqui</a>.
            </p>
          )}
        </motion.div>
      </motion.div>
    </div>
  );
}
