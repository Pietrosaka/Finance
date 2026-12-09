import { useEffect, useState } from "react";
import { Show, useUser } from "@clerk/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Database, ShieldCheck, Trash2, UserCog } from "lucide-react";
import { toast } from "sonner";
import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api";
import type { MeResposta } from "@/lib/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

export default function Perfil() {
  const { user } = useUser();
  const queryClient = useQueryClient();
  const [nome, setNome] = useState("");

  const me = useQuery({
    queryKey: ["me"],
    queryFn: () => apiGet<MeResposta>("/me"),
  });

  useEffect(() => {
    if (me.data) setNome(me.data.name);
  }, [me.data?.name]);

  const salvar = useMutation({
    mutationFn: () => apiPatch<MeResposta>("/me", { name: nome.trim() }),
    onSuccess: () => {
      toast.success("Perfil atualizado!");
      queryClient.invalidateQueries({ queryKey: ["me"] });
    },
    onError: () => toast.error("Não foi possível salvar o perfil"),
  });

  const recarregarDemo = useMutation({
    mutationFn: () => apiPost<{ ok: boolean }>("/me/dados-demo"),
    onSuccess: () => {
      toast.success("Dados de demonstração recarregados!");
      queryClient.invalidateQueries();
    },
    onError: () => toast.error("Não foi possível recarregar os dados"),
  });

  const limparTudo = useMutation({
    mutationFn: () => apiDelete<{ ok: boolean }>("/me/dados"),
    onSuccess: () => {
      toast.success("Todos os seus dados financeiros foram removidos");
      queryClient.invalidateQueries();
    },
    onError: () => toast.error("Não foi possível limpar os dados"),
  });

  const email = user?.primaryEmailAddress?.emailAddress || me.data?.email || "—";

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <p className="text-xs font-mono font-medium uppercase tracking-[0.18em] text-emerald-400">
          Configurações
        </p>
        <h1 className="mt-1 flex items-center gap-2 font-heading text-2xl font-bold tracking-tight text-slate-100 sm:text-3xl">
          <UserCog className="size-6 text-emerald-400" /> Perfil
        </h1>
      </div>

      {/* Dados pessoais */}
      <Card className="border-slate-800 bg-card" data-testid="card-perfil">
        <CardHeader>
          <CardTitle className="font-heading text-lg text-slate-100">Dados pessoais</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {me.isLoading ? (
            <Skeleton className="h-24 w-full" />
          ) : (
            <>
              <div className="grid gap-2">
                <Label htmlFor="perfil-nome">Nome de exibição</Label>
                <Input
                  id="perfil-nome" value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Como você quer ser chamado?"
                  data-testid="input-perfil-nome"
                />
              </div>
              <div className="grid gap-2">
                <Label>E-mail da conta</Label>
                <Input value={email} disabled className="text-slate-400" data-testid="perfil-email" />
                <p className="text-xs text-slate-500">O e-mail é gerenciado pela autenticação segura da conta.</p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Button onClick={() => salvar.mutate()} disabled={salvar.isPending || !nome.trim()} data-testid="botao-salvar-perfil">
                  <CheckCircle2 className="size-4" /> {salvar.isPending ? "Salvando…" : "Salvar alterações"}
                </Button>
                {me.data?.role === "admin" && (
                  <Badge variant="outline" className="border-emerald-500/50 bg-emerald-500/10 text-emerald-300" data-testid="badge-admin">
                    <ShieldCheck className="mr-1 size-3" /> Administrador
                  </Badge>
                )}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Dados financeiros */}
      <Card className="border-slate-800 bg-card" data-testid="card-dados">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 font-heading text-lg text-slate-100">
            <Database className="size-4 text-sky-400" /> Meus dados financeiros
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-slate-400">
            {me.data?.tem_dados
              ? "Sua conta possui transações, contas, categorias, metas e orçamentos cadastrados."
              : "Sua conta está sem dados financeiros no momento."}
          </p>
          <div className="flex flex-wrap gap-3">
            <Button
              variant="outline"
              onClick={() => { if (window.confirm("Isso vai apagar seus dados atuais e recriar os dados de demonstração. Continuar?")) recarregarDemo.mutate(); }}
              disabled={recarregarDemo.isPending}
              data-testid="botao-recarregar-demo"
            >
              Recarregar dados de exemplo
            </Button>
            <Button
              variant="destructive"
              onClick={() => { if (window.confirm("ATENÇÃO: isso apaga TODOS os seus dados financeiros, inclusive transações e metas. Esta ação não pode ser desfeita. Continuar?")) limparTudo.mutate(); }}
              disabled={limparTudo.isPending}
              data-testid="botao-limpar-dados"
            >
              <Trash2 className="size-4" /> Apagar todos os meus dados
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
