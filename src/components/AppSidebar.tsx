import { LayoutDashboard, Calendar, Briefcase, Users, BarChart3, Settings, Store, Copy, Check, LogOut, Shield, Eye, ContactRound } from "lucide-react";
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
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

const WhatsAppIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
  </svg>
);

const menuGroups = [
  {
    label: "Principal",
    items: [
      { title: "Dashboard", url: "/dashboard", icon: LayoutDashboard },
      { title: "Agendamentos", url: "/agendamentos", icon: Calendar },
    ],
  },
  {
    label: "Negócio",
    items: [
      { title: "Serviços", url: "/servicos", icon: Briefcase },
      { title: "Profissionais", url: "/profissionais", icon: Users },
      { title: "Clientes", url: "/clientes", icon: ContactRound },
    ],
  },
  {
    label: "Ferramentas",
    items: [
      { title: "Relatórios", url: "/relatorios", icon: BarChart3 },
      { title: "WhatsApp", url: "/whatsapp", icon: WhatsAppIcon },
    ],
  },
  {
    label: "Sistema",
    items: [
      { title: "Configurações", url: "/configuracoes", icon: Settings },
      { title: "Preview Loja", url: "/preview-loja", icon: Eye },
    ],
  },
];

interface AppSidebarProps {
  novosAgendamentos?: number;
  onResetNovos?: () => void;
}

export function AppSidebar({ novosAgendamentos = 0, onResetNovos }: AppSidebarProps) {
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
    <Sidebar collapsible="none" className="border-r border-border/50">
      <SidebarHeader className="p-4 pb-2">
        <div className="flex items-center gap-2 px-1">
          <img src={logoAgendatize} alt="Agendatize" className="h-8 object-contain" />
        </div>
      </SidebarHeader>

      <SidebarContent>
        {menuGroups.map((group) => (
          <SidebarGroup key={group.label} className="py-1">
            <SidebarGroupLabel className="text-[10px] uppercase tracking-widest text-muted-foreground/60 font-semibold px-3">
              {group.label}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => (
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
                        <item.icon className="h-4 w-4" />
                        <span className="text-sm">{item.title}</span>
                        {item.url === "/agendamentos" && novosAgendamentos > 0 && (
                          <Badge className="ml-auto bg-destructive text-destructive-foreground text-[10px] px-1.5 py-0 min-w-[18px] h-[18px] flex items-center justify-center">
                            {novosAgendamentos > 9 ? "9+" : novosAgendamentos}
                          </Badge>
                        )}
                      </NavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}

        {isAdmin && (
          <SidebarGroup className="py-1">
            <SidebarGroupLabel className="text-[10px] uppercase tracking-widest text-muted-foreground/60 font-semibold px-3">
              Administração
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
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
                      <Shield className="h-4 w-4" />
                      <span className="text-sm">Painel Admin</span>
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>

      <SidebarFooter className="p-3 space-y-2 border-t border-border/50">
        <div className="flex items-center gap-3 rounded-lg bg-muted/50 p-2.5">
          <div className="h-9 w-9 rounded-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-primary-foreground text-sm font-bold shrink-0">
            {(user?.user_metadata?.full_name || user?.email || "U").charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-foreground truncate">{user?.user_metadata?.full_name || "Usuário"}</p>
            <p className="text-[11px] text-muted-foreground truncate">{user?.email}</p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-1">
          <Button
            variant="ghost"
            size="sm"
            className="h-8 text-xs gap-1 text-muted-foreground hover:text-secondary hover:bg-secondary/10"
            onClick={() => window.open(lojaSlug ? `/agendamento/${lojaSlug}` : `/agendamento-publico?prestador=${user?.id}`, "_blank")}
          >
            <Store className="h-3.5 w-3.5" />
            Loja
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-8 text-xs gap-1 text-muted-foreground hover:text-primary hover:bg-primary/10"
            onClick={handleCopyLink}
          >
            {linkCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {linkCopied ? "Copiado" : "Link"}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-8 text-xs gap-1 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
            onClick={handleSignOut}
          >
            <LogOut className="h-3.5 w-3.5" />
            Sair
          </Button>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
