import { useState, useMemo } from "react";
import {
  startOfMonth, endOfMonth, startOfWeek, endOfWeek, eachDayOfInterval,
  format, isSameMonth, isSameDay, addMonths, subMonths, parseISO, isToday,
} from "date-fns";
import { ptBR } from "date-fns/locale";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAgendamentosMes } from "@/hooks/useAgendamentos";

interface Props {
  onDayClick: (date: Date) => void;
  onAgendamentoClick: (agendamento: any) => void;
}

export default function CalendarioMensal({ onDayClick, onAgendamentoClick }: Props) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const { data: agendamentos = [] } = useAgendamentosMes(currentDate);

  const days = useMemo(() => {
    const monthStart = startOfMonth(currentDate);
    const monthEnd = endOfMonth(currentDate);
    const calStart = startOfWeek(monthStart, { locale: ptBR });
    const calEnd = endOfWeek(monthEnd, { locale: ptBR });
    return eachDayOfInterval({ start: calStart, end: calEnd });
  }, [currentDate]);

  const agByDay = useMemo(() => {
    const map: Record<string, any[]> = {};
    agendamentos.forEach((a: any) => {
      const key = format(parseISO(a.data_hora), "yyyy-MM-dd");
      (map[key] ||= []).push(a);
    });
    return map;
  }, [agendamentos]);

  const weekDays = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="icon" onClick={() => setCurrentDate(subMonths(currentDate, 1))}>
          <ChevronLeft className="h-5 w-5" />
        </Button>
        <h3 className="text-lg font-semibold capitalize text-foreground">
          {format(currentDate, "MMMM yyyy", { locale: ptBR })}
        </h3>
        <Button variant="ghost" size="icon" onClick={() => setCurrentDate(addMonths(currentDate, 1))}>
          <ChevronRight className="h-5 w-5" />
        </Button>
      </div>

      <div className="grid grid-cols-7 gap-px bg-border rounded-xl overflow-hidden">
        {weekDays.map((d) => (
          <div key={d} className="bg-muted px-1 py-2 text-center text-xs font-medium text-muted-foreground">
            {d}
          </div>
        ))}
        {days.map((day) => {
          const key = format(day, "yyyy-MM-dd");
          const dayAgs = agByDay[key] || [];
          const inMonth = isSameMonth(day, currentDate);
          return (
            <div
              key={key}
              onClick={() => onDayClick(day)}
              className={`min-h-[80px] p-1 bg-card cursor-pointer hover:bg-accent/50 transition-colors ${
                !inMonth ? "opacity-40" : ""
              } ${isToday(day) ? "ring-2 ring-primary ring-inset" : ""}`}
            >
              <span className={`text-xs font-medium ${isToday(day) ? "text-primary" : "text-foreground"}`}>
                {format(day, "d")}
              </span>
              <div className="mt-0.5 space-y-0.5">
                {dayAgs.slice(0, 3).map((ag: any) => (
                  <div
                    key={ag.id}
                    onClick={(e) => { e.stopPropagation(); onAgendamentoClick(ag); }}
                    className="text-[10px] leading-tight px-1 py-0.5 rounded truncate text-white cursor-pointer"
                    style={{ backgroundColor: ag.servicos?.cor || "hsl(var(--primary))" }}
                  >
                    {format(parseISO(ag.data_hora), "HH:mm")} {ag.cliente_nome.split(" ")[0]}
                  </div>
                ))}
                {dayAgs.length > 3 && (
                  <span className="text-[10px] text-muted-foreground">+{dayAgs.length - 3}</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
