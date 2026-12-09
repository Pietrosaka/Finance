import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BrainCircuit, Send, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { apiDelete, apiGet, apiPost } from "@/lib/api";
import type { AiMessage } from "@/lib/types";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const SUGESTOES = [
  "Analise meus gastos deste mês e aponte desperdícios",
  "Quais hábitos financeiros eu deveria mudar?",
  "Como posso economizar mais nos próximos meses?",
  "Meus orçamentos estão saudáveis?",
  "Dê 3 sugestões práticas para aumentar minha economia",
];

export default function AssistenteIA() {
  const queryClient = useQueryClient();
  const [mensagem, setMensagem] = useState("");
  const fimRef = useRef<HTMLDivElement>(null);

  const historico = useQuery({
    queryKey: ["ia-historico"],
    queryFn: () => apiGet<AiMessage[]>("/ia/historico"),
  });

  const mensagens = historico.data ?? [];

  useEffect(() => {
    fimRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [mensagens.length]);

  const enviar = useMutation({
    mutationFn: (texto: string) => apiPost<AiMessage>("/ia/chat", { mensagem: texto }),
    onSuccess: () => {
      setMensagem("");
      queryClient.invalidateQueries({ queryKey: ["ia-historico"] });
    },
    onError: (erro: Error & { status?: number }) => {
      if (erro.status === 502) {
        toast.error("O assistente está indisponível neste momento. Tente novamente em instantes.");
      } else {
        toast.error("Não foi possível enviar a mensagem.");
      }
    },
  });

  const limpar = useMutation({
    mutationFn: () => apiDelete("/ia/historico"),
    onSuccess: () => {
      toast.success("Conversa limpa");
      queryClient.invalidateQueries({ queryKey: ["ia-historico"] });
    },
  });

  const enviarMensagem = (texto: string) => {
    const t = texto.trim();
    if (!t || enviar.isPending) return;
    setMensagem("");
    enviar.mutate(t);
  };

  return (
    <div className="mx-auto flex h-[calc(100svh-9rem)] max-w-4xl flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 py-4">
        <div>
          <p className="text-xs font-mono font-medium uppercase tracking-[0.18em] text-emerald-400">
            Inteligência artificial
          </p>
          <h1 className="mt-1 flex items-center gap-2 font-heading text-2xl font-bold tracking-tight text-slate-100">
            <BrainCircuit className="size-6 text-emerald-400" /> Assistente Financeiro
          </h1>
        </div>
        {mensagens.length > 0 && (
          <Button variant="ghost" size="sm" className="text-slate-400 hover:text-red-300" onClick={() => { if (window.confirm("Limpar toda a conversa?")) limpar.mutate(); }} data-testid="botao-limpar-conversa">
            <Trash2 className="size-4" /> Limpar conversa
          </Button>
        )}
      </div>

      <Card className="flex min-h-0 flex-1 flex-col border-slate-800 bg-[#0B1329]" data-testid="chat-assistente">
        {/* Mensagens */}
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
          {historico.isLoading ? (
            <p className="py-10 text-center text-sm text-slate-500">Carregando conversa…</p>
          ) : mensagens.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center" data-testid="chat-vazio">
              <div className="flex size-14 items-center justify-center rounded-2xl bg-emerald-500/10">
                <Sparkles className="size-7 text-emerald-400" />
              </div>
              <h2 className="mt-4 font-heading text-xl font-semibold text-slate-100">
                Olá! Sou seu analista financeiro com IA
              </h2>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-400">
                Eu analiso seus dados reais — receitas, despesas, cartões, orçamentos e metas —
                para identificar hábitos e sugerir melhorias. Pergunte qualquer coisa sobre seu dinheiro!
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                {SUGESTOES.map((s) => (
                  <button
                    key={s}
                    onClick={() => enviarMensagem(s)}
                    className="rounded-full border border-slate-700 bg-slate-900/60 px-3.5 py-1.5 text-xs text-slate-300 transition-colors hover:border-emerald-500/50 hover:text-emerald-300"
                    data-testid={`sugestao-${s.slice(0, 20).toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            mensagens.map((m) => (
              <div
                key={m.id}
                className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}
                data-testid={`mensagem-${m.role}`}
              >
                <div
                  className={cn(
                    "max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-relaxed",
                    m.role === "user"
                      ? "rounded-br-md bg-emerald-500/15 text-emerald-50"
                      : "rounded-bl-md border border-slate-800 bg-slate-900/70 text-slate-200",
                  )}
                >
                  {m.role === "assistant" && (
                    <span className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                      <BrainCircuit className="size-3.5" /> Assistente
                    </span>
                  )}
                  {m.content}
                </div>
              </div>
            ))
          )}
          {enviar.isPending && (
            <div className="flex justify-start" data-testid="chat-digitando">
              <div className="rounded-2xl rounded-bl-md border border-slate-800 bg-slate-900/70 px-4 py-3">
                <span className="flex gap-1">
                  <span className="size-2 animate-bounce rounded-full bg-emerald-400 [animation-delay:0ms]" />
                  <span className="size-2 animate-bounce rounded-full bg-emerald-400 [animation-delay:150ms]" />
                  <span className="size-2 animate-bounce rounded-full bg-emerald-400 [animation-delay:300ms]" />
                </span>
              </div>
            </div>
          )}
          <div ref={fimRef} />
        </div>

        {/* Entrada */}
        <div className="border-t border-slate-800 p-3 sm:p-4">
          <form
            className="flex gap-2"
            onSubmit={(e) => { e.preventDefault(); enviarMensagem(mensagem); }}
            data-testid="form-chat"
          >
            <Input
              value={mensagem}
              onChange={(e) => setMensagem(e.target.value)}
              placeholder="Pergunte sobre seus gastos, metas ou hábitos…"
              disabled={enviar.isPending}
              className="flex-1 border-slate-700 bg-slate-900/60"
              data-testid="input-chat"
            />
            <Button type="submit" disabled={enviar.isPending || !mensagem.trim()} data-testid="botao-enviar-chat">
              <Send className="size-4" />
            </Button>
          </form>
          <p className="mt-2 text-center text-[11px] text-slate-600">
            <Badge variant="outline" className="mr-1 border-slate-700 text-slate-500">IA</Badge>
            As respostas são baseadas nos seus dados reais do Finance.com.
          </p>
        </div>
      </Card>
    </div>
  );
}
