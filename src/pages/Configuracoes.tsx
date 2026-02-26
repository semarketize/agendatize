import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function Configuracoes() {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold text-foreground">Configurações</h1>
      <Tabs defaultValue="perfil">
        <TabsList>
          <TabsTrigger value="perfil">Perfil</TabsTrigger>
          <TabsTrigger value="horarios">Horários</TabsTrigger>
          <TabsTrigger value="loja">Loja Pública</TabsTrigger>
          <TabsTrigger value="cupons">Cupons</TabsTrigger>
          <TabsTrigger value="diagnostico">Diagnóstico</TabsTrigger>
        </TabsList>
        <TabsContent value="perfil">
          <Card className="border-0 shadow-lg">
            <CardHeader><CardTitle>Perfil do Negócio</CardTitle></CardHeader>
            <CardContent><p className="text-muted-foreground">Formulário de perfil será implementado na Fase 3.</p></CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="horarios">
          <Card className="border-0 shadow-lg">
            <CardHeader><CardTitle>Horários de Funcionamento</CardTitle></CardHeader>
            <CardContent><p className="text-muted-foreground">Configuração de horários será implementada na Fase 3.</p></CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="loja">
          <Card className="border-0 shadow-lg">
            <CardHeader><CardTitle>Loja Pública</CardTitle></CardHeader>
            <CardContent><p className="text-muted-foreground">Configuração da loja pública será implementada na Fase 3.</p></CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="cupons">
          <Card className="border-0 shadow-lg">
            <CardHeader><CardTitle>Cupons de Desconto</CardTitle></CardHeader>
            <CardContent><p className="text-muted-foreground">Gestão de cupons será implementada na Fase 3.</p></CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="diagnostico">
          <Card className="border-0 shadow-lg">
            <CardHeader><CardTitle>Diagnóstico</CardTitle></CardHeader>
            <CardContent><p className="text-muted-foreground">Diagnóstico do sistema será implementado na Fase 3.</p></CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
