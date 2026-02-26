import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function Profissionais() {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold text-foreground">Minha Equipe</h1>
      <Card className="border-0 shadow-lg">
        <CardHeader><CardTitle>Profissionais</CardTitle></CardHeader>
        <CardContent>
          <p className="text-muted-foreground">Grid de profissionais com CRUD será implementado na próxima fase.</p>
        </CardContent>
      </Card>
    </div>
  );
}
