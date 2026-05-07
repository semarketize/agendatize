import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useRelatoriosData } from "@/hooks/useRelatoriosData";
import { useRelatorioComissoes } from "@/hooks/useRelatorioComissoes";
import { useDashboardMetrics } from "@/hooks/useDashboardMetrics";
import { formatCurrency } from "@/utils/dateUtils";
import { exportToCsv } from "@/utils/exportCsv";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from "recharts";
import { DollarSign, CalendarCheck, Users, TrendingUp, Download, ChevronLeft, ChevronRight } from "lucide-react";
import { format, subMonths } from "date-fns";
import { ptBR } from "date-fns/locale";

const PIE_COLORS = ["hsl(217, 91%, 60%)", "hsl(160, 84%, 39%)", "hsl(239, 84%, 67%)", "hsl(0, 84%, 60%)"];

export default function Relatorios() {
  const { data: relatorios, isLoading: loadingRel } = useRelatoriosData();
  const { data: metrics, isLoading: loadingMetrics } = useDashboardMetrics();
  const [mesesAtras, setMesesAtras] = useState(0);
  const { data: comissoes, isLoading: loadingComissoes } = useRelatorioComissoes(mesesAtras);

  const mesLabel = format(subMonths(new Date(), mesesAtras), "MMMM yyyy", { locale: ptBR });

  const kpis = [
    { label: "Hoje", value: metrics?.agendamentosHoje ?? 0, icon: CalendarCheck, fmt: (v: number) => String(v) },
    { label: "Faturamento Mês", value: metrics?.faturamento ?? 0, icon: DollarSign, fmt: formatCurrency },
    { label: "Clientes Únicos", value: metrics?.totalClientes ?? 0, icon: Users, fmt: (v: number) => String(v) },
    { label: "Taxa Conclusão", value: metrics?.taxaConclusao ?? 0, icon: TrendingUp, fmt: (v: number) => `${v}%` },
  ];

  const totalComissoes = comissoes?.reduce((s, c) => s + c.comissao, 0) || 0;

  const exportarComissoes = () => {
    if (!comissoes) return;
    const rows = comissoes.map((c) => ({
      Profissional: c.nome,
      Atendimentos: c.totalAtendimentos,
      Faturamento: c.faturamento,
      Tipo: c.tipoPagamento === "percentual" ? `${c.percentualComissao}%` : `R$${c.valorFixo}`,
      "Comissão": c.comissao,
    }));
    exportToCsv(`comissoes_${mesLabel.replace(/\s/g, "_")}`, rows);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Relatórios</h1>
        <p className="text-sm text-muted-foreground">Acompanhe métricas e desempenho do seu negócio</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {kpis.map((k) => (
          <Card key={k.label} className="border-0 shadow-sm hover:shadow-md transition-all duration-300 hover:-translate-y-0.5">
            <CardContent className="pt-6 flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center shadow-sm shrink-0">
                <k.icon className="h-5 w-5 text-white" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{k.label}</p>
                <p className="text-xl font-bold text-foreground">
                  {loadingMetrics ? "..." : k.fmt(k.value)}
                </p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Tabs defaultValue="geral">
        <TabsList>
          <TabsTrigger value="geral">Geral</TabsTrigger>
          <TabsTrigger value="comissoes">Comissões por Profissional</TabsTrigger>
        </TabsList>

        <TabsContent value="geral" className="space-y-6 mt-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="border-0 shadow-lg">
              <CardHeader><CardTitle>Faturamento Mensal</CardTitle></CardHeader>
              <CardContent>
                {loadingRel ? (
                  <p className="text-muted-foreground text-center py-10">Carregando...</p>
                ) : (
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={relatorios?.faturamentoMensal}>
                      <XAxis dataKey="mes" tick={{ fontSize: 12 }} />
                      <YAxis tickFormatter={(v) => `R$${v}`} tick={{ fontSize: 12 }} />
                      <Tooltip formatter={(v: number) => formatCurrency(v)} />
                      <Bar dataKey="valor" fill="hsl(217, 91%, 60%)" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            <Card className="border-0 shadow-lg">
              <CardHeader><CardTitle>Agendamentos por Status</CardTitle></CardHeader>
              <CardContent>
                {loadingRel ? (
                  <p className="text-muted-foreground text-center py-10">Carregando...</p>
                ) : relatorios?.statusData.length === 0 ? (
                  <p className="text-muted-foreground text-center py-10">Sem dados</p>
                ) : (
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie data={relatorios?.statusData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={100} label>
                        {relatorios?.statusData.map((_, i) => (
                          <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Legend />
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="comissoes" className="space-y-4 mt-4">
          <Card className="border-0 shadow-lg">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Comissões por Profissional</CardTitle>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="icon" onClick={() => setMesesAtras((m) => m + 1)}>
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <span className="text-sm font-medium capitalize min-w-[120px] text-center">{mesLabel}</span>
                  <Button variant="outline" size="icon" disabled={mesesAtras === 0} onClick={() => setMesesAtras((m) => Math.max(0, m - 1))}>
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {loadingComissoes ? (
                <p className="text-muted-foreground text-center py-10">Carregando...</p>
              ) : !comissoes || comissoes.length === 0 ? (
                <p className="text-muted-foreground text-center py-10">Nenhum profissional encontrado</p>
              ) : (
                <>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Profissional</TableHead>
                        <TableHead className="text-center">Atendimentos</TableHead>
                        <TableHead className="text-right">Faturamento</TableHead>
                        <TableHead className="text-center">Tipo</TableHead>
                        <TableHead className="text-right">Comissão</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {comissoes.map((c) => (
                        <TableRow key={c.id}>
                          <TableCell className="font-medium">{c.nome}</TableCell>
                          <TableCell className="text-center">{c.totalAtendimentos}</TableCell>
                          <TableCell className="text-right">{formatCurrency(c.faturamento)}</TableCell>
                          <TableCell className="text-center text-xs">
                            {c.tipoPagamento === "percentual"
                              ? `${c.percentualComissao}%`
                              : `${formatCurrency(c.valorFixo || 0)}/atd`}
                          </TableCell>
                          <TableCell className="text-right font-bold text-primary">
                            {formatCurrency(c.comissao)}
                          </TableCell>
                        </TableRow>
                      ))}
                      <TableRow className="bg-muted/50">
                        <TableCell colSpan={4} className="font-bold">Total</TableCell>
                        <TableCell className="text-right font-bold text-primary">
                          {formatCurrency(totalComissoes)}
                        </TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>

                  <div className="flex justify-end mt-4">
                    <Button variant="outline" size="sm" onClick={exportarComissoes}>
                      <Download className="h-4 w-4 mr-2" /> Exportar CSV
                    </Button>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
