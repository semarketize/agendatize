import { format, addMinutes, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";

export const formatDateTime = (date: string | Date) =>
  format(typeof date === "string" ? parseISO(date) : date, "dd/MM/yyyy HH:mm", { locale: ptBR });

export const getWeekDayName = (day: number) =>
  ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"][day];

export const calculateEndTime = (startDate: Date, durationMin: number) =>
  addMinutes(startDate, durationMin);

export const formatCurrency = (value: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);

export const timeSlots = Array.from({ length: 28 }, (_, i) => {
  const h = Math.floor(i / 2) + 7;
  const m = (i % 2) * 30;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
});
