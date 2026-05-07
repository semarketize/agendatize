import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSearchParams } from "react-router-dom";
import PerfilTab from "@/components/configuracoes/PerfilTab";
import HorariosTab from "@/components/configuracoes/HorariosTab";
import CuponsTab from "@/components/configuracoes/CuponsTab";
import LojaPublicaTab from "@/components/configuracoes/LojaPublicaTab";
import DiagnosticoTab from "@/components/configuracoes/DiagnosticoTab";
import IntegracoesTab from "@/components/configuracoes/IntegracoesTab";
import WhatsAppTab from "@/components/configuracoes/WhatsAppTab";

export default function Configuracoes() {
  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get("tab") || "perfil";

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold text-foreground">Configurações</h1>
      <Tabs defaultValue={initialTab}>
        <TabsList className="flex-wrap">
          <TabsTrigger value="perfil">Perfil</TabsTrigger>
          <TabsTrigger value="horarios">Horários</TabsTrigger>
          <TabsTrigger value="cupons">Cupons</TabsTrigger>
          <TabsTrigger value="loja">Loja Pública</TabsTrigger>
          <TabsTrigger value="diagnostico">Diagnóstico</TabsTrigger>
          <TabsTrigger value="integracoes">Integrações</TabsTrigger>
          <TabsTrigger value="whatsapp">WhatsApp</TabsTrigger>
        </TabsList>
        <TabsContent value="perfil"><PerfilTab /></TabsContent>
        <TabsContent value="horarios"><HorariosTab /></TabsContent>
        <TabsContent value="cupons"><CuponsTab /></TabsContent>
        <TabsContent value="loja"><LojaPublicaTab /></TabsContent>
        <TabsContent value="diagnostico"><DiagnosticoTab /></TabsContent>
        <TabsContent value="integracoes"><IntegracoesTab /></TabsContent>
        <TabsContent value="whatsapp"><WhatsAppTab /></TabsContent>
      </Tabs>
    </div>
  );
}
