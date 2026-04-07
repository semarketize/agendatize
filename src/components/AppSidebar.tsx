import { LayoutDashboard, Calendar, Briefcase, Users, BarChart3, Settings, Store, Copy, Check, LogOut, Shield, Eye, Bell } from "lucide-react";
import { NavLink } from "@/components/NavLink";
import { useLocation, useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import { getSlugForPrestador } from "@/utils/lojaPublicaUtils";
import { useAuth } from "@/contexts/AuthContext";
import { useAdminCheck } from "@/hooks/useAdminCheck";
import logoAgendatize from "@/assets/logo_agendatize.png";
import { Badge } from "@/components/ui/badge";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator,
  useSidebar } from
"@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

const menuItems = [
  { title: "Dashboard", url: "/dashboard", icon: LayoutDashboard },
  { title: "Agendamentos", url: "/agendamentos", icon: Calendar },
  { title: "Serviços", url: "/servicos", icon: Briefcase },
  { title: "Profissionais", url: "/profissionais", icon: Users },
  { title: "Relatórios", url: "/relatorios", icon: BarChart3 },
  { title: "Configurações", url: "/configuracoes", icon: Settings },
  { title: "Preview Loja", url: "/preview-loja", icon: Eye },
];

interface AppSidebarProps {
  novosAgendamentos?: number;
  onResetNovos?: () => void;
}

export function AppSidebar({ novosAgendamentos = 0, onResetNovos }: AppSidebarProps) {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const location = useLocation();
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const { isAdmin } = useAdminCheck();
  const [linkCopied, setLinkCopied] = useState(false);
  const [lojaSlug, setLojaSlug] = useState<string | null>(null);

  useEffect(() => {
    if (user?.id) {
      getSlugForPrestador(user.id).then(setLojaSlug);
    }
  }, [user?.id]);

  // Reset notification count when navigating to agendamentos
  useEffect(() => {
    if (location.pathname === "/agendamentos" && novosAgendamentos > 0) {
      onResetNovos?.();
    }
  }, [location.pathname, novosAgendamentos, onResetNovos]);

  const lojaUrl = lojaSlug
    ? `${window.location.origin}/agendamento/${lojaSlug}`
    : `${window.location.origin}/agendamento-publico?prestador=${user?.id}`;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(lojaUrl);
    setLinkCopied(true);
    toast.success("Link copiado!");
    setTimeout(() => setLinkCopied(false), 2000);
  };

  const handleSignOut = async () => {
    await signOut();
    navigate("/auth");
  };

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="p-4">
        <div className="flex items-center gap-2">
          <img src={logoAgendatize} alt="Agendatize" className="h-8 object-contain" />
          {!collapsed}
        </div>
      </SidebarHeader>

      <SidebarSeparator />

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {menuItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    asChild
                    isActive={location.pathname === item.url}
                    tooltip={item.title}
                  >
                    <NavLink
                      to={item.url}
                      end
                      className="transition-all duration-200 relative"
                      activeClassName="bg-primary text-primary-foreground shadow-sm"
                    >
                      <item.icon className="h-5 w-5" />
                      {!collapsed && <span className="font-medium">{item.title}</span>}
                      {item.url === "/agendamentos" && novosAgendamentos > 0 && (
                        <Badge className="ml-auto bg-destructive text-destructive-foreground text-[10px] px-1.5 py-0 min-w-[18px] h-[18px] flex items-center justify-center">
                          {novosAgendamentos > 9 ? "9+" : novosAgendamentos}
                        </Badge>
                      )}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
              {isAdmin && (
                <SidebarMenuItem>
                  <SidebarMenuButton
                    asChild
                    isActive={location.pathname.startsWith("/admin")}
                    tooltip="Admin"
                  >
                    <NavLink
                      to="/admin"
                      className="transition-all duration-200"
                      activeClassName="bg-primary text-primary-foreground shadow-sm"
                    >
                      <Shield className="h-5 w-5" />
                      {!collapsed && <span className="font-medium">Admin</span>}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              )}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarSeparator />

      <SidebarFooter className="p-3 space-y-3">
        {!collapsed &&
          <>
            <div className="rounded-lg bg-muted p-3">
              <p className="text-sm font-medium text-foreground truncate">{user?.user_metadata?.full_name || "Usuário"}</p>
              <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-1">Ações Rápidas</p>
              <Button
                variant="ghost"
                size="sm"
                className="w-full justify-start gap-2 text-secondary hover:bg-secondary/10"
                onClick={() => window.open(lojaSlug ? `/agendamento/${lojaSlug}` : `/agendamento-publico?prestador=${user?.id}`, "_blank")}
              >
                <Store className="h-4 w-4" />
                Visualizar Loja
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="w-full justify-start gap-2 text-primary hover:bg-primary/10"
                onClick={handleCopyLink}
              >
                {linkCopied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {linkCopied ? "Link Copiado!" : "Copiar Link"}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="w-full justify-start gap-2 text-destructive hover:bg-destructive/10"
                onClick={handleSignOut}
              >
                <LogOut className="h-4 w-4" />
                Sair
              </Button>
            </div>
          </>
        }
        {collapsed &&
          <Button variant="ghost" size="icon" className="text-destructive" onClick={handleSignOut}>
            <LogOut className="h-4 w-4" />
          </Button>
        }
      </SidebarFooter>
    </Sidebar>
  );
}
