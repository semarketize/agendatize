import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { AppLayout } from "@/components/AppLayout";
import { AdminLayout } from "@/components/admin/AdminLayout";
import Auth from "./pages/Auth";
import Dashboard from "./pages/Dashboard";
import Agendamentos from "./pages/Agendamentos";
import Servicos from "./pages/Servicos";
import Profissionais from "./pages/Profissionais";
import Relatorios from "./pages/Relatorios";
import Configuracoes from "./pages/Configuracoes";
import PreviewLoja from "./pages/PreviewLoja";
import AgendamentoPublico from "./pages/AgendamentoPublico";
import AgendamentoConfirmado from "./pages/AgendamentoConfirmado";
import Onboarding from "./pages/Onboarding";
import NotFound from "./pages/NotFound";
import ResetPassword from "./pages/ResetPassword";
import LandingPage from "./pages/LandingPage";
import CancelarAgendamento from "./pages/CancelarAgendamento";
import Termos from "./pages/Termos";
import Avaliar from "./pages/Avaliar";
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminUsuarios from "./pages/admin/AdminUsuarios";
import AdminLojas from "./pages/admin/AdminLojas";
import AdminAgendamentos from "./pages/admin/AdminAgendamentos";
import AdminRelatorios from "./pages/admin/AdminRelatorios";
import AdminCupons from "./pages/admin/AdminCupons";
import AdminNotificacoes from "./pages/admin/AdminNotificacoes";
import AdminLogs from "./pages/admin/AdminLogs";
import AdminConfiguracoes from "./pages/admin/AdminConfiguracoes";
import AdminWhatsApp from "./pages/admin/AdminWhatsApp";
import WhatsAppChat from "./pages/WhatsAppChat";
import Clientes from "./pages/Clientes";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/auth" element={<Auth />} />
            <Route path="/agendamento/:slug" element={<AgendamentoPublico />} />
            <Route path="/agendamento-publico" element={<AgendamentoPublico />} />
            <Route path="/agendamento-confirmado" element={<AgendamentoConfirmado />} />
            <Route path="/cancelar/:token" element={<CancelarAgendamento />} />
            <Route path="/termos/:slug" element={<Termos />} />
            <Route path="/avaliar/:token" element={<Avaliar />} />
            <Route path="/onboarding" element={<Onboarding />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route element={<AppLayout />}>
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/agendamentos" element={<Agendamentos />} />
              <Route path="/servicos" element={<Servicos />} />
              <Route path="/profissionais" element={<Profissionais />} />
              <Route path="/relatorios" element={<Relatorios />} />
              <Route path="/configuracoes" element={<Configuracoes />} />
              <Route path="/preview-loja" element={<PreviewLoja />} />
              <Route path="/whatsapp" element={<WhatsAppChat />} />
              <Route path="/clientes" element={<Clientes />} />
            </Route>
            <Route element={<AdminLayout />}>
              <Route path="/admin" element={<AdminDashboard />} />
              <Route path="/admin/usuarios" element={<AdminUsuarios />} />
              <Route path="/admin/lojas" element={<AdminLojas />} />
              <Route path="/admin/agendamentos" element={<AdminAgendamentos />} />
              <Route path="/admin/cupons" element={<AdminCupons />} />
              <Route path="/admin/notificacoes" element={<AdminNotificacoes />} />
              <Route path="/admin/logs" element={<AdminLogs />} />
              <Route path="/admin/relatorios" element={<AdminRelatorios />} />
              <Route path="/admin/configuracoes" element={<AdminConfiguracoes />} />
              <Route path="/admin/whatsapp" element={<AdminWhatsApp />} />
            </Route>
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
