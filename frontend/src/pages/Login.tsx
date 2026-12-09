import { SignIn } from "@clerk/react";
import { Link } from "react-router-dom";
import { ArrowLeft, ShieldCheck, Sparkles, TrendingUp } from "lucide-react";

export default function Login() {
  return (
    <div className="tech-mesh flex min-h-svh text-foreground">
      {/* Painel de marca — oculto em telas menores */}
      <div className="hidden flex-col justify-between border-r border-slate-800/60 p-10 lg:flex lg:w-[45%]">
        <Link to="/" className="flex items-center gap-2.5" data-testid="login-voltar-logo">
          <div className="flex size-9 items-center justify-center rounded-xl bg-emerald-500 font-heading text-lg font-bold text-emerald-950">
            F
          </div>
          <span className="font-heading text-lg font-bold tracking-tight">
            Finance<span className="text-emerald-400">.com</span>
          </span>
        </Link>
        <div>
          <h1 className="font-heading text-4xl font-bold leading-tight tracking-tight text-slate-50">
            Bem-vindo de volta ao seu controle financeiro
          </h1>
          <p className="mt-4 max-w-md text-slate-400">
            Acompanhe receitas, despesas, cartões e metas com gráficos em tempo real
            e um assistente de IA que entende seus hábitos.
          </p>
          <ul className="mt-8 space-y-3 text-sm text-slate-300">
            <li className="flex items-center gap-3">
              <TrendingUp className="size-4 text-emerald-400" /> Indicadores atualizados automaticamente
            </li>
            <li className="flex items-center gap-3">
              <Sparkles className="size-4 text-emerald-400" /> Análises inteligentes dos seus gastos
            </li>
            <li className="flex items-center gap-3">
              <ShieldCheck className="size-4 text-emerald-400" /> Sessão protegida e dados isolados
            </li>
          </ul>
        </div>
        <p className="text-xs text-slate-600">Finance.com — Controle financeiro inteligente</p>
      </div>

      {/* Formulário */}
      <div className="flex flex-1 flex-col">
        <div className="p-4 lg:hidden">
          <Link to="/" className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-slate-200" data-testid="login-voltar">
            <ArrowLeft className="size-4" /> Voltar para a página inicial
          </Link>
        </div>
        <div className="flex flex-1 items-center justify-center p-6" data-testid="login-conteudo">
          <SignIn routing="path" path="/login" signUpUrl="/cadastro" withSignUp />
        </div>
      </div>
    </div>
  );
}
