
  import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { Show, SignOutButton, UserButton, useUser } from "@clerk/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeftRight, Bell, ChartBar, CreditCard, LayoutDashboard, Menu,
  Sparkles, Target, UserCog, Wallet, ShieldCheck, X,
} from "lucide-react";
import { toast } from "sonner";
import { apiGet, apiPost } from "@/lib/api";
import type { MeResposta, Notificacao, NotificacoesResposta } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Popover, PopoverContent, PopoverTrigger,
} from "@/components/ui/popover";

const NAV = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/transacoes", label: "Transações", icon: ArrowLeftRight },
  { to: "/contas-cartoes", label: "Contas & Cartões", icon: Wallet },
  { to: "/planejamento", label: "Planejamento", icon: Target },
  { to: "/relatorios", label: "Relatórios", icon: ChartBar },
  { to: "/ia-assistente", label: "Assistente IA", icon: Sparkles },
  { to: "/perfil", label: "Perfil", icon: UserCog },
];

const NIVEL_ESTILO: Record<Notificacao["nivel"], string> = {
  info: "border-sky-500/40 bg-sky-500/10 text-sky-200",
  aviso: "border-amber-500/40 bg-amber-500/10 text-amber-200",
  critico: "border-red-500/40 bg-red-500/10 text-red-200",
};

export default function Layout() {
  const navigate = useNavigate();
  const { user } = useUser();
  const queryClient = useQueryClient();
  const [menuAberto, setMenuAberto] = useState(false);
  const [notifAberto, setNotifAberto] = useState(false);

  const me = useQuery({
    queryKey: ["me"],
    queryFn: () => apiGet<MeResposta>("/me"),
    staleTime: 60_000,
  });

  const notificacoes = useQuery({
    queryKey: ["notificacoes"],
    queryFn: () => apiGet<NotificacoesResposta>("/notificacoes"),
    refetchInterval: 120_000,
  });

  const marcarLidas = useMutation({
    mutationFn: (chaves: string[]) => apiPost<NotificacoesResposta>("/notificacoes/ler", { chaves }),
    onSuccess: (data) => {
      queryClient.setQueryData(["notificacoes"], data);
      queryClient.invalidateQueries({ queryKey: ["painel"] });
    },
  });

  const itens = notificacoes.data?.itens ?? [];
  const naoLidas = notificacoes.data?.nao_lidas ?? 0;

  const nav = (includeAdmin: boolean) => (
    <nav className="flex flex-col gap-1 px-3" data-testid="nav-principal">
      {NAV.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          onClick={() => setMenuAberto(false)}
          className={({ isActive }) =>
            cn(
              "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
              isActive
                ? "bg-emerald-500/15 text-emerald-300"
                : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-100",
            )
          }
          data-testid={`nav-${item.to.replace("/", "")}`}
        >
          <item.icon className="size-4.5" />
          {item.label}
        </NavLink>
      ))}
      {includeAdmin && (
        <NavLink
          to="/admin"
          onClick={() => setMenuAberto(false)}
          className={({ isActive }) =>
            cn(
              "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
              isActive
                ? "bg-emerald-500/15 text-emerald-300"
                : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-100",
            )
          }
          data-testid="nav-admin"
        >
          <ShieldCheck className="size-4.5" />
          Administração
        </NavLink>
      )}
    </nav>
  );

  const logo = (
    <div className="flex items-center gap-2.5 px-6 py-6">
      <div className="flex size-9 items-center justify-center rounded-xl bg-emerald-500 font-heading text-lg font-bold text-emerald-950">
        F
      </div>
      <span className="font-heading text-lg font-bold tracking-tight text-slate-100">
        Finance<span className="text-emerald-400">.com</span>
      </span>
    </div>
  );

  return (
    <div className="min-h-svh bg-background text-foreground">
      {/* Sidebar desktop */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r border-sidebar-border bg-sidebar lg:flex">
        {logo}
        {nav(me.data?.role === "admin")}
        <div className="mt-auto border-t border-sidebar-border p-4">
          <div className="flex items-center gap-3">
            <UserButton />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-slate-200" data-testid="sidebar-user-name">
                {user?.fullName || user?.primaryEmailAddress?.emailAddress || "Usuário"}
              </p>
              <p className="truncate text-xs text-slate-500">
                {me.data?.role === "admin" ? "Administrador" : "Conta pessoal"}
              </p>
            </div>
          </div>
        </div>
      </aside>

      {/* Menu mobile */}
      {menuAberto && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={() => setMenuAberto(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-64 flex-col border-r border-sidebar-border bg-sidebar">
            <div className="flex items-center justify-between pr-4">
              {logo}
              <Button variant="ghost" size="icon" onClick={() => setMenuAberto(false)} data-testid="mobile-menu-close">
                <X className="size-5" />
              </Button>
            </div>
            {nav(me.data?.role === "admin")}
            <div className="mt-auto p-4">
              <SignOutButton>
                <Button
                  variant="outline"
                  className="w-full"
                  data-testid="mobile-signout-button"
                  onClick={() => toast.info("Sessão encerrada")}
                >
                  Sair da conta
                </Button>
              </SignOutButton>
            </div>
          </aside>
        </div>
      )}

      <div className="lg:pl-60">
        {/* Topbar */}
        <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#090D16]/85 backdrop-blur-xl">
          <div className="flex h-14 items-center gap-3 px-4 sm:px-6">
            <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMenuAberto(true)} data-testid="mobile-menu-open">
              <Menu className="size-5" />
            </Button>
            <div className="ml-auto flex items-center gap-2">
              <Popover open={notifAberto} onOpenChange={setNotifAberto}>
                <PopoverTrigger
                  render={
                    <Button variant="ghost" size="icon" className="relative" data-testid="notificacoes-botao" />
                  }
                >
                  <Bell className="size-5" />
                  {naoLidas > 0 && (
                    <span
                      className="absolute -right-0.5 -top-0.5 flex size-4.5 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white"
                      data-testid="notificacoes-contador"
                    >
                      {naoLidas}
                    </span>
                  )}
                </PopoverTrigger>
                <PopoverContent align="end" className="w-96 border-slate-800 bg-card p-0">
                  <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
                    <p className="text-sm font-semibold text-slate-100">Notificações</p>
                    {itens.length > 0 && (
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => marcarLidas.mutate(itens.map((i) => i.key))}
                        data-testid="notificacoes-marcar-lidas"
                      >
                        Marcar todas como lidas
                      </Button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto p-2" data-testid="notificacoes-lista">
                    {notificacoes.isLoading ? (
                      <p className="px-3 py-6 text-center text-sm text-slate-500">Carregando…</p>
                    ) : itens.length === 0 ? (
                      <p className="px-3 py-6 text-center text-sm text-slate-500">
                        Tudo em dia! Nenhum alerta no momento.
                      </p>
                    ) : (
                      itens.map((n) => (
                        <div
                          key={n.key}
                          className={cn(
                            "mb-2 rounded-lg border p-3 last:mb-0",
                            NIVEL_ESTILO[n.nivel],
                            n.lida && "opacity-50",
                          )}
                          data-testid={`notificacao-item-${n.tipo}`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-semibold">{n.titulo}</p>
                            {n.tipo === "fatura" && <Badge variant="outline" className="shrink-0 border-current">Fatura</Badge>}
                          </div>
                          <p className="mt-1 text-xs opacity-80">{n.mensagem}</p>
                        </div>
                      ))
                    )}
                  </div>
                </PopoverContent>
              </Popover>
              <div className="lg:hidden">
                <UserButton />
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8" data-testid="conteudo-principal">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
