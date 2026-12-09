import { SignUp } from "@clerk/react";
import { Link } from "react-router-dom";
import { ArrowLeft, BarChart3, BrainCircuit, Target } from "lucide-react";

export default function Cadastro() {
  return (
    <div className="tech-mesh flex min-h-svh text-foreground">
      {/* Painel de marca — oculto em telas menores */}
      <div className="hidden flex-col justify-between border-r border-slate-800/60 p-10 lg:flex lg:w-[45%]">
        <Link to="/" className="flex items-center gap-2.5" data-testid="cadastro-voltar-logo">
          <div className="flex size-9 items-center justify-center rounded-xl bg-emerald-500 font-heading text-lg font-bold text-emerald-950">
            F
          </div>
          <span className="font-heading text-lg font-bold tracking-tight">
            Finance<span className="text-emerald-400">.com</span>
          </span>
        </Link>
        <div>
          <h1 className="font-heading text-4xl font-bold leading-tight tracking-tight text-slate-50">
            Crie sua conta e organize suas finanças hoje
          </h1>
          <p className="mt-4 max-w-md text-slate-400">
            Em minutos você terá dashboard, controle de cartões, metas de economia
            e um assistente de IA analisando seus gastos.
          </p>
          <ul className="mt-8 space-y-3 text-sm text-slate-300">
            <li className="flex items-center gap-3">
              <BarChart3 className="size-4 text-emerald-400" /> Dashboard com gráficos interativos
            </li>
            <li className="flex items-center gap-3">
              <Target className="size-4 text-emerald-400" /> Metas e limites mensais por categoria
            </li>
            <li className="flex items-center gap-3">
              <BrainCircuit className="size-4 text-emerald-400" /> Assistente de IA financeiro
            </li>
          </ul>
        </div>
        <p className="text-xs text-slate-600">Grátis, simples e em português.</p>
      </div>

      {/* Formulário */}
      <div className="flex flex-1 flex-col">
        <div className="p-4 lg:hidden">
          <Link to="/" className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-slate-200" data-testid="cadastro-voltar">
            <ArrowLeft className="size-4" /> Voltar para a página inicial
          </Link>
        </div>
        <div className="flex flex-1 items-center justify-center p-6" data-testid="cadastro-conteudo">
          <SignUp routing="path" path="/cadastro" signInUrl="/login" />
        </div>
      </div>
    </div>
  );
}
