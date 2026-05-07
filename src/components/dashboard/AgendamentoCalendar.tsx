import { useState, useMemo, useCallback } from "react";
import {
  format, startOfWeek, endOfWeek, startOfMonth, endOfMonth,
  eachDayOfInterval, eachHourOfInterval, isSameDay, isSameMonth,
  addMonths, subMonths, addWeeks, subWeeks, addDays, subDays,
  parseISO, setHours, setMinutes, differenceInMinutes, isToday,
} from "date-fns";
import { ptBR } from "date-fns/locale";
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, List, GripVertical, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { AgendamentoWithServico } from "@/hooks/useAgendamentos";
import { useUpdateAgendamento } from "@/hooks/useAgendamentos";
import { addMinutes } from "date-fns";
import { toast } from "sonner";

type ViewMode = "month" | "week" | "day";

const statusColors: Record<string, string> = {
  agendado: "bg-blue-500",
  confirmado: "bg-emerald-500",
  realizado: "bg-primary",
  cancelado: "bg-destructive",
};

interface Props {
  agendamentos: AgendamentoWithServico[];
  onClickAgendamento: (a: AgendamentoWithServico) => void;
  onNewAgendamento: (date?: Date) => void;
}

export default function AgendamentoCalendar({ agendamentos, onClickAgendamento, onNewAgendamento }: Props) {
  const [view, setView] = useState<ViewMode>("week");
  const [currentDate, setCurrentDate] = useState(new Date());
  const updateMutation = useUpdateAgendamento();
  const [dragItem, setDragItem] = useState<AgendamentoWithServico | null>(null);

  const navigate = (dir: 1 | -1) => {
    if (view === "month") setCurrentDate(dir === 1 ? addMonths(currentDate, 1) : subMonths(currentDate, 1));
    else if (view === "week") setCurrentDate(dir === 1 ? addWeeks(currentDate, 1) : subWeeks(currentDate, 1));
    else setCurrentDate(dir === 1 ? addDays(currentDate, 1) : subDays(currentDate, 1));
  };

  const goToday = () => setCurrentDate(new Date());

  const title = useMemo(() => {
    if (view === "month") return format(currentDate, "MMMM yyyy", { locale: ptBR });
    if (view === "day") return format(currentDate, "EEEE, dd 'de' MMMM", { locale: ptBR });
    const ws = startOfWeek(currentDate, { weekStartsOn: 0 });
    const we = endOfWeek(currentDate, { weekStartsOn: 0 });
    return `${format(ws, "dd MMM", { locale: ptBR })} — ${format(we, "dd MMM yyyy", { locale: ptBR })}`;
  }, [currentDate, view]);

  const handleDrop = useCallback(async (a: AgendamentoWithServico, newDate: Date) => {
    if (a.status === "cancelado" || a.status === "realizado") return;
    const oldStart = new Date(a.data_hora);
    const duration = differenceInMinutes(new Date(a.data_fim), oldStart);
    const newEnd = addMinutes(newDate, duration);
    try {
      await updateMutation.mutateAsync({
        id: a.id,
        data_hora: newDate.toISOString(),
        data_fim: newEnd.toISOString(),
      });
      toast.success("Agendamento reagendado!");
    } catch {
      toast.error("Erro ao reagendar");
    }
  }, [updateMutation]);

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => navigate(-1)}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={goToday}>Hoje</Button>
          <Button variant="outline" size="sm" onClick={() => navigate(1)}>
            <ChevronRight className="h-4 w-4" />
          </Button>
          <h2 className="text-lg font-semibold capitalize ml-2">{title}</h2>
        </div>
        <div className="flex gap-1 bg-muted rounded-lg p-1">
          {(["day", "week", "month"] as ViewMode[]).map((v) => (
            <Button
              key={v}
              size="sm"
              variant={view === v ? "default" : "ghost"}
              className="text-xs px-3"
              onClick={() => setView(v)}
            >
              {v === "day" ? "Dia" : v === "week" ? "Semana" : "Mês"}
            </Button>
          ))}
        </div>
      </div>

      {/* Calendar body */}
      {view === "month" ? (
        <MonthView
          currentDate={currentDate}
          agendamentos={agendamentos}
          onClick={onClickAgendamento}
          onNew={onNewAgendamento}
          onDayClick={(d) => { setCurrentDate(d); setView("day"); }}
        />
      ) : (
        <TimeGridView
          view={view}
          currentDate={currentDate}
          agendamentos={agendamentos}
          onClick={onClickAgendamento}
          onNew={onNewAgendamento}
          dragItem={dragItem}
          setDragItem={setDragItem}
          onDrop={handleDrop}
        />
      )}
    </div>
  );
}

/* ── Month View ── */
function MonthView({
  currentDate, agendamentos, onClick, onNew, onDayClick,
}: {
  currentDate: Date;
  agendamentos: AgendamentoWithServico[];
  onClick: (a: AgendamentoWithServico) => void;
  onNew: (d?: Date) => void;
  onDayClick: (d: Date) => void;
}) {
  const ms = startOfMonth(currentDate);
  const me = endOfMonth(currentDate);
  const ws = startOfWeek(ms, { weekStartsOn: 0 });
  const we = endOfWeek(me, { weekStartsOn: 0 });
  const days = eachDayOfInterval({ start: ws, end: we });

  const dayNames = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

  const agByDay = useMemo(() => {
    const map: Record<string, AgendamentoWithServico[]> = {};
    agendamentos.forEach((a) => {
      const key = format(new Date(a.data_hora), "yyyy-MM-dd");
      (map[key] ||= []).push(a);
    });
    return map;
  }, [agendamentos]);

  return (
    <div className="border rounded-lg overflow-hidden">
      <div className="grid grid-cols-7 bg-muted">
        {dayNames.map((d) => (
          <div key={d} className="text-center text-xs font-medium text-muted-foreground py-2">{d}</div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.map((day) => {
          const key = format(day, "yyyy-MM-dd");
          const dayAgs = agByDay[key] || [];
          const inMonth = isSameMonth(day, currentDate);
          return (
            <div
              key={key}
              className={cn(
                "min-h-[100px] border-t border-r p-1 cursor-pointer hover:bg-muted/50 transition-colors",
                !inMonth && "opacity-40",
                isToday(day) && "bg-primary/5",
              )}
              onClick={() => onDayClick(day)}
              onDoubleClick={() => onNew(day)}
            >
              <div className={cn(
                "text-xs font-medium mb-1 w-6 h-6 flex items-center justify-center rounded-full",
                isToday(day) && "bg-primary text-primary-foreground",
              )}>
                {format(day, "d")}
              </div>
              <div className="space-y-0.5">
                {dayAgs.slice(0, 3).map((a) => (
                  <div
                    key={a.id}
                    className={cn("text-[10px] px-1 py-0.5 rounded truncate text-white cursor-pointer", statusColors[a.status || "agendado"])}
                    onClick={(e) => { e.stopPropagation(); onClick(a); }}
                    title={`${format(new Date(a.data_hora), "HH:mm")} ${a.cliente_nome}`}
                  >
                    {format(new Date(a.data_hora), "HH:mm")} {a.cliente_nome}
                  </div>
                ))}
                {dayAgs.length > 3 && (
                  <div className="text-[10px] text-muted-foreground text-center">+{dayAgs.length - 3} mais</div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ── Time Grid (Day / Week) ── */
const HOUR_HEIGHT = 60;
const START_HOUR = 7;
const END_HOUR = 21;
const hours = Array.from({ length: END_HOUR - START_HOUR }, (_, i) => START_HOUR + i);

function TimeGridView({
  view, currentDate, agendamentos, onClick, onNew, dragItem, setDragItem, onDrop,
}: {
  view: "day" | "week";
  currentDate: Date;
  agendamentos: AgendamentoWithServico[];
  onClick: (a: AgendamentoWithServico) => void;
  onNew: (d?: Date) => void;
  dragItem: AgendamentoWithServico | null;
  setDragItem: (a: AgendamentoWithServico | null) => void;
  onDrop: (a: AgendamentoWithServico, newDate: Date) => void;
}) {
  const days = view === "week"
    ? eachDayOfInterval({ start: startOfWeek(currentDate, { weekStartsOn: 0 }), end: endOfWeek(currentDate, { weekStartsOn: 0 }) })
    : [currentDate];

  const agByDay = useMemo(() => {
    const map: Record<string, AgendamentoWithServico[]> = {};
    agendamentos.forEach((a) => {
      const key = format(new Date(a.data_hora), "yyyy-MM-dd");
      (map[key] ||= []).push(a);
    });
    return map;
  }, [agendamentos]);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  };

  const handleDropOnCell = (day: Date, hour: number, e: React.DragEvent) => {
    e.preventDefault();
    if (!dragItem) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const yOffset = e.clientY - rect.top;
    const minuteOffset = Math.round((yOffset / HOUR_HEIGHT) * 60 / 15) * 15;
    const newDate = setMinutes(setHours(day, hour), minuteOffset);
    onDrop(dragItem, newDate);
    setDragItem(null);
  };

  return (
    <div className="border rounded-lg overflow-auto max-h-[calc(100vh-280px)]">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-background border-b">
        <div className="grid" style={{ gridTemplateColumns: `60px repeat(${days.length}, 1fr)` }}>
          <div className="border-r p-2" />
          {days.map((day) => (
            <div
              key={day.toISOString()}
              className={cn(
                "text-center py-2 border-r",
                isToday(day) && "bg-primary/5",
              )}
            >
              <div className="text-xs text-muted-foreground">{format(day, "EEE", { locale: ptBR })}</div>
              <div className={cn(
                "text-sm font-semibold w-8 h-8 flex items-center justify-center rounded-full mx-auto",
                isToday(day) && "bg-primary text-primary-foreground",
              )}>
                {format(day, "d")}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Body */}
      <div className="relative">
        <div className="grid" style={{ gridTemplateColumns: `60px repeat(${days.length}, 1fr)` }}>
          {hours.map((hour) => (
            <div key={`time-${hour}`} className="contents">
              <div
                className="border-r border-b text-xs text-muted-foreground text-right pr-2 pt-1"
                style={{ height: HOUR_HEIGHT }}
              >
                {String(hour).padStart(2, "0")}:00
              </div>
              {days.map((day) => {
                const key = format(day, "yyyy-MM-dd");
                return (
                  <div
                    key={`${key}-${hour}`}
                    className="border-r border-b relative"
                    style={{ height: HOUR_HEIGHT }}
                    onDragOver={handleDragOver}
                    onDrop={(e) => handleDropOnCell(day, hour, e)}
                    onDoubleClick={() => {
                      const d = setMinutes(setHours(new Date(day), hour), 0);
                      onNew(d);
                    }}
                  >
                    {/* Half-hour line */}
                    <div className="absolute left-0 right-0 top-1/2 border-t border-dashed border-muted-foreground/10" />
                  </div>
                );
              })}
            </div>
          ))}
        </div>

        {/* Events overlay */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ marginLeft: 60 }}
        >
          <div className="grid h-full" style={{ gridTemplateColumns: `repeat(${days.length}, 1fr)` }}>
            {days.map((day, colIdx) => {
              const key = format(day, "yyyy-MM-dd");
              const dayAgs = agByDay[key] || [];
              return (
                <div key={key} className="relative">
                  {dayAgs.map((a) => {
                    const start = new Date(a.data_hora);
                    const end = new Date(a.data_fim);
                    const startMin = (start.getHours() - START_HOUR) * 60 + start.getMinutes();
                    const duration = differenceInMinutes(end, start);
                    if (startMin < 0) return null;
                    const top = (startMin / 60) * HOUR_HEIGHT;
                    const height = Math.max((duration / 60) * HOUR_HEIGHT, 20);

                    return (
                      <div
                        key={a.id}
                        draggable={a.status !== "cancelado" && a.status !== "realizado"}
                        onDragStart={() => setDragItem(a)}
                        onDragEnd={() => setDragItem(null)}
                        className={cn(
                          "absolute left-0.5 right-0.5 rounded px-1.5 py-0.5 text-white text-[11px] leading-tight cursor-pointer pointer-events-auto overflow-hidden shadow-sm transition-opacity",
                          statusColors[a.status || "agendado"],
                          dragItem?.id === a.id && "opacity-50",
                        )}
                        style={{ top, height, minHeight: 20 }}
                        onClick={() => onClick(a)}
                        title={`${a.cliente_nome} — ${a.servicos?.nome || ""}`}
                      >
                        <div className="font-semibold truncate">{format(start, "HH:mm")} {a.cliente_nome}</div>
                        {height > 30 && <div className="truncate opacity-80">{a.servicos?.nome}</div>}
                        {height > 50 && a.profissionais && <div className="truncate opacity-70">{a.profissionais.nome}</div>}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}