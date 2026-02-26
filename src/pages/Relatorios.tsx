import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function Relatorios() {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold text-foreground">Relatórios</h1>
      <Card className="border-0 shadow-lg">
        <CardHeader><CardTitle>Métricas e Gráficos</CardTitle></CardHeader>
        <CardContent>
          <p className="text-muted-foreground">KPIs e gráficos serão implementados na Fase 3.</p>
        </CardContent>
      </Card>
    </div>
  );
}
