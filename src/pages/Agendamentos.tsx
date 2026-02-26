import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function Agendamentos() {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold text-foreground">Agendamentos</h1>
      <Card className="border-0 shadow-lg">
        <CardHeader><CardTitle>Lista de Agendamentos</CardTitle></CardHeader>
        <CardContent>
          <p className="text-muted-foreground">Filtros e lista de agendamentos serão implementados na próxima fase.</p>
        </CardContent>
      </Card>
    </div>
  );
}
