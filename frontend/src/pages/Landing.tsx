import { Show } from "@clerk/react";
import { Link, Navigate } from "react-router-dom";
import {
  ArrowDownRight, ArrowUpRight, BarChart3, BrainCircuit, CreditCard,
  ShieldCheck, Sparkles, Target, Wallet,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatBRL } from "@/lib/format";
import { cn } from "@/lib/utils";

const RECURSOS = [
  {
    icone: BarChart3,
    titulo: "Dashboard completo",
    texto: "Saldo, receitas, despesas e gráficos sempre atualizados automaticamente.",
  },
  {
    icone: CreditCard,
    titulo: "Contas e cartões",
    texto: "Limite disponível, faturas e vencimentos de todos os seus cartões em um só lugar.",
  },
  {
    icone: Target,
    titulo: "Metas e orçamentos",
    texto: "Planeje sua economia com metas e limites mensais por categoria.",
  },
  {
    icone: BrainCircuit,
    titulo: "Assistente de IA",
    texto: "Análise inteligente dos seus hábitos financeiros com sugestões práticas.",
  },
  {
    icone: Wallet,
    titulo: "Histórico completo",
    texto: "Todas as movimentações com filtros, pesquisa e relatórios mensais e anuais.",
  },
  {
    icone: ShieldCheck,
    titulo: "Seguro por padrão",
    texto: "Autenticação segura, dados isolados por usuário e alertas automáticos.",
  },
];

const PREVIEW = [
  { rotulo: "Saldo total", valor: 12540.32, cor: "text-slate-100" },
  { rotulo: "Receitas do mês", valor: 8450.0, cor: "text-emerald-400" },
  { rotulo: "Despesas do mês", valor: 5230.75, cor: "text-red-400" },
  { rotulo: "Economia do mês", valor: 3219.25, cor: "text-sky-400" },
];

export default function Landing() {
  return (
    <>
      <Show when="signed-in">
        <Navigate to="/dashboard" replace />
      </Show>
      <div className="tech-mesh min-h-svh text-foreground">
        {/* Navbar */}
        <header className="sticky top-0 z-30 border-b border-slate-800/60 bg-[#090D16]/85 backdrop-blur-xl">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
            <div className="flex items-center gap-2.5">
              <div className="flex size-9 items-center justify-center rounded-xl bg-emerald-500 font-heading text-lg font-bold text-emerald-950">
                F
              </div>
              <span className="font-heading text-lg font-bold tracking-tight">
                Finance<span className="text-emerald-400">.com</span>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Link to="/login" className={buttonVariants({ variant: "ghost", size: "sm" })} data-testid="landing-entrar">
                Entrar
              </Link>
              <Link to="/cadastro" className={buttonVariants({ size: "sm" })} data-testid="landing-criar-conta">
                Criar conta grátis
              </Link>
            </div>
          </div>
        </header>

        {/* Hero */}
        <section className="mx-auto grid max-w-6xl gap-12 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:items-center lg:py-24">
          <div>
            <Badge variant="outline" className="border-emerald-500/40 bg-emerald-500/10 text-emerald-300">
              <Sparkles className="mr-1 size-3" /> Controle financeiro com IA
            </Badge>
            <h1 className="mt-5 font-heading text-4xl font-bold leading-tight tracking-tight text-slate-50 sm:text-5xl">
              Suas finanças sob controle,{" "}
              <span className="bg-gradient-to-r from-emerald-400 to-sky-400 bg-clip-text text-transparent">
                sem complicação
              </span>
            </h1>
            <p className="mt-5 max-w-lg text-lg leading-relaxed text-slate-400">
              Organize receitas e despesas, acompanhe cartões e faturas, defina metas de economia
              e receba análises inteligentes dos seus hábitos financeiros. Tudo em português,
              na palma da sua mão.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/cadastro" className={buttonVariants({ size: "lg" })} data-testid="hero-criar-conta">
                Começar agora — é grátis
              </Link>
              <Link
                to="/login"
                className={buttonVariants({ variant: "outline", size: "lg" })}
                data-testid="hero-entrar"
              >
                Já tenho conta
              </Link>
            </div>
          </div>

          {/* Prévia de métricas */}
          <div className="rounded-2xl border border-slate-800 bg-card/80 p-6 shadow-2xl shadow-emerald-950/20">
            <p className="text-xs font-mono font-medium uppercase tracking-[0.18em] text-emerald-400">
              Visão geral
            </p>
            <div className="mt-4 grid grid-cols-2 gap-4">
              {PREVIEW.map((m) => (
                <div key={m.rotulo} className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                  <p className="text-xs text-slate-500">{m.rotulo}</p>
                  <p className={cn("valor-financeiro mt-1 text-xl font-semibold", m.cor)}>
                    {formatBRL(m.valor)}
                  </p>
                </div>
              ))}
            </div>
            <div className="mt-4 flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/60 p-4">
              <div className="flex items-center gap-2 text-sm text-emerald-300">
                <ArrowUpRight className="size-4" /> Receitas
              </div>
              <div className="h-2 w-32 overflow-hidden rounded-full bg-slate-800">
                <div className="h-full w-[62%] rounded-full bg-emerald-500" />
              </div>
              <div className="flex items-center gap-2 text-sm text-red-300">
                <ArrowDownRight className="size-4" /> Despesas
              </div>
              <div className="h-2 w-32 overflow-hidden rounded-full bg-slate-800">
                <div className="h-full w-[38%] rounded-full bg-red-500" />
              </div>
            </div>
          </div>
        </section>

        {/* Recursos */}
        <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
          <h2 className="font-heading text-3xl font-bold tracking-tight text-slate-100">
            Tudo que você precisa para organizar seu dinheiro
          </h2>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {RECURSOS.map((r) => (
              <div
                key={r.titulo}
                className="rounded-xl border border-slate-800 bg-card p-6 transition-transform hover:-translate-y-0.5"
              >
                <div className="flex size-10 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-400">
                  <r.icone className="size-5" />
                </div>
                <h3 className="mt-4 font-heading text-lg font-semibold text-slate-100">{r.titulo}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{r.texto}</p>
              </div>
            ))}
          </div>
        </section>

        <footer className="border-t border-slate-800/60 py-8 text-center text-sm text-slate-500">
          Finance.com — Controle financeiro inteligente, visual e sem complicação.
        </footer>
      </div>
    </>
  );
}
