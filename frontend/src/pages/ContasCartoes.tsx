import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, CreditCard, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api";
import type { Account, CartaoResumo, PainelData, TipoConta } from "@/lib/types";
import { formatBRL, formatPct } from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const CORES = ["#10B981", "#3B82F6", "#8B5CF6", "#F59E0B", "#EC4899", "#06B6D4", "#F97316"];

interface ContaForm {
  name: string;
  type: TipoConta;
  balance: string;
  credit_limit: string;
  closing_day: string;
  due_day: string;
  brand: string;
  color: string;
}

const FORM_VAZIO: ContaForm = {
  name: "", type: "banco", balance: "0", credit_limit: "0",
  closing_day: "1", due_day: "10", brand: "", color: "#3B82F6",
};

export default function ContasCartoes() {
  const queryClient = useQueryClient();
  const [aberto, setAberto] = useState(false);
  const [editando, setEditando] = useState<Account | null>(null);
  const [form, setForm] = useState<ContaForm>(FORM_VAZIO);

  const contas = useQuery({ queryKey: ["contas"], queryFn: () => apiGet<Account[]>("/contas") });
  const painel = useQuery({
    queryKey: ["painel"],
    queryFn: () => apiGet<PainelData>("/painel"),
    staleTime: 30_000,
  });

  const cartoesInfo = painel.data?.cartoes ?? [];

  const salvar = useMutation({
    mutationFn: async () => {
      if (!form.name.trim()) throw new Error("Informe o nome da conta");
      const corpo = {
        name: form.name.trim(),
        type: form.type,
        balance: Number(form.balance.replace(",", ".")) || 0,
        credit_limit: Number(form.credit_limit.replace(",", ".")) || 0,
        closing_day: Math.min(Math.max(Number(form.closing_day) || 1, 1), 28),
        due_day: Math.min(Math.max(Number(form.due_day) || 10, 1), 28),
        brand: form.brand.trim(),
        color: form.color,
      };
      if (editando) return apiPatch<Account>(`/contas/${editando.id}`, corpo);
      return apiPost<Account>("/contas", corpo);
    },
    onSuccess: () => {
      toast.success(editando ? "Conta atualizada!" : "Conta criada com sucesso!");
      setAberto(false);
      queryClient.invalidateQueries({ queryKey: ["contas"] });
      queryClient.invalidateQueries({ queryKey: ["painel"] });
    },
    onError: (erro: Error) => toast.error(erro.message),
  });

  const excluir = useMutation({
    mutationFn: (id: string) => apiDelete(`/contas/${id}`),
    onSuccess: () => {
      toast.success("Conta excluída");
      queryClient.invalidateQueries({ queryKey: ["contas"] });
      queryClient.invalidateQueries({ queryKey: ["painel"] });
    },
    onError: () => toast.error("Não foi possível excluir a conta"),
  });

  const abrirNova = (tipo: TipoConta = "banco") => {
    setEditando(null);
    setForm({ ...FORM_VAZIO, type: tipo });
    setAberto(true);
  };

  const abrirEditar = (c: Account) => {
    setEditando(c);
    setForm({
      name: c.name,
      type: c.type,
      balance: String(c.balance),
      credit_limit: String(c.credit_limit),
      closing_day: String(c.closing_day),
      due_day: String(c.due_day),
      brand: c.brand,
      color: c.color,
    });
    setAberto(true);
  };

  const bancos = (contas.data ?? []).filter((c) => c.type === "banco");
  const saldoBancos = bancos.reduce((acc, c) => acc + c.balance, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-mono font-medium uppercase tracking-[0.18em] text-emerald-400">
            Carteiras
          </p>
          <h1 className="mt-1 font-heading text-2xl font-bold tracking-tight text-slate-100 sm:text-3xl">
            Contas & Cartões
          </h1>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => abrirNova("banco")} data-testid="botao-nova-conta">
            <Building2 className="size-4" /> Nova conta bancária
          </Button>
          <Button onClick={() => abrirNova("cartao")} className="bg-blue-600 text-white hover:bg-blue-500" data-testid="botao-novo-cartao">
            <CreditCard className="size-4" /> Novo cartão
          </Button>
        </div>
      </div>

      {/* ===== Contas bancárias ===== */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-heading text-lg font-semibold text-slate-200">
            Contas bancárias
            <span className="valor-financeiro ml-3 text-sm font-semibold text-sky-400" data-testid="saldo-total-contas">
              {formatBRL(saldoBancos)}
            </span>
          </h2>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {contas.isLoading ? (
            Array.from({ length: 2 }).map((_, i) => <Skeleton key={i} className="h-36 rounded-xl" />)
          ) : bancos.length === 0 ? (
            <Card className="border-dashed border-slate-800 bg-card md:col-span-2 xl:col-span-3">
              <CardContent className="p-8 text-center text-sm text-slate-500">
                Nenhuma conta bancária cadastrada. Adicione a sua primeira!
              </CardContent>
            </Card>
          ) : (
            bancos.map((c) => (
              <Card key={c.id} className="kpi-card border-slate-800 bg-card" data-testid={`conta-${c.name.toLowerCase()}`}>
                <CardContent className="p-5">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex size-10 items-center justify-center rounded-lg" style={{ backgroundColor: `${c.color}22` }}>
                        <Building2 className="size-5" style={{ color: c.color }} />
                      </div>
                      <div>
                        <p className="font-semibold text-slate-100">{c.name}</p>
                        <p className="text-xs text-slate-500">Conta bancária</p>
                      </div>
                    </div>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon-xs" onClick={() => abrirEditar(c)} data-testid={`botao-editar-conta-${c.id}`}>
                        <Pencil className="size-3.5" />
                      </Button>
                      <Button variant="ghost" size="icon-xs" className="text-red-400 hover:text-red-300" onClick={() => { if (window.confirm(`Excluir a conta "${c.name}"?`)) excluir.mutate(c.id); }} data-testid={`botao-excluir-conta-${c.id}`}>
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                  <p className="valor-financeiro mt-4 text-2xl font-semibold text-slate-50" data-testid={`saldo-${c.id}`}>
                    {formatBRL(c.balance)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">Saldo disponível</p>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </section>

      {/* ===== Cartões de crédito ===== */}
      <section>
        <h2 className="mb-3 font-heading text-lg font-semibold text-slate-200">Cartões de crédito</h2>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
          {contas.isLoading ? (
            <Skeleton className="h-56 rounded-xl" />
          ) : (contas.data ?? []).filter((c) => c.type === "cartao").length === 0 ? (
            <Card className="border-dashed border-slate-800 bg-card md:col-span-2 xl:col-span-3">
              <CardContent className="p-8 text-center text-sm text-slate-500">
                Nenhum cartão de crédito cadastrado. Adicione o seu!
              </CardContent>
            </Card>
          ) : (
            (contas.data ?? []).filter((c) => c.type === "cartao").map((c) => {
              const info = cartoesInfo.find((i: CartaoResumo) => i.id === c.id);
              const pct = info?.pct_uso ?? 0;
              const vencendo = (info?.dias_para_vencimento ?? 99) <= 5;
              return (
                <div key={c.id} className="space-y-3" data-testid={`cartao-${c.name.toLowerCase()}`}>
                  {/* Cartão visual */}
                  <div
                    className="relative h-44 overflow-hidden rounded-2xl p-5 shadow-xl transition-transform hover:-translate-y-1"
                    style={{ background: `linear-gradient(135deg, ${c.color} 0%, #0F172A 130%)` }}
                  >
                    <div className="absolute -right-8 -top-8 size-36 rounded-full bg-white/10" />
                    <div className="absolute -bottom-10 -left-6 size-32 rounded-full bg-black/20" />
                    <div className="flex items-start justify-between">
                      <span className="font-heading text-lg font-bold text-white drop-shadow">{c.name}</span>
                      <span className="rounded-md bg-black/30 px-2 py-1 text-xs font-semibold uppercase tracking-wider text-white/90">
                        {c.brand || "Crédito"}
                      </span>
                    </div>
                    <p className="valor-financeiro mt-8 text-lg tracking-[0.2em] text-white/80">•••• •••• •••• 42{c.due_day}</p>
                    <div className="mt-4 flex items-end justify-between">
                      <div>
                        <p className="text-[10px] uppercase tracking-wider text-white/60">Limite disponível</p>
                        <p className="valor-financeiro text-xl font-bold text-white" data-testid={`limite-disponivel-${c.id}`}>
                          {formatBRL(info?.disponivel ?? c.credit_limit)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] uppercase tracking-wider text-white/60">Fecha dia</p>
                        <p className="text-sm font-semibold text-white">{c.closing_day}</p>
                      </div>
                    </div>
                  </div>

                  {/* Detalhes da fatura */}
                  <Card className="border-slate-800 bg-card">
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between">
                        <p className="text-sm text-slate-400">Fatura atual</p>
                        <Badge variant="outline" className={cn(vencendo ? "border-red-500/50 text-red-300" : "border-slate-700 text-slate-400")} data-testid={`vencimento-${c.id}`}>
                          vence em {info?.dias_para_vencimento ?? "—"} dia(s)
                        </Badge>
                      </div>
                      <p className="valor-financeiro mt-1 text-xl font-semibold text-slate-50" data-testid={`fatura-${c.id}`}>
                        {formatBRL(info?.utilizado ?? 0)}
                      </p>
                      <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                        <span>Limite total: {formatBRL(c.credit_limit)}</span>
                        <span>{formatPct(pct)} usado</span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-800">
                        <div
                          className={cn("h-full rounded-full", pct > 80 ? "bg-red-500" : "bg-emerald-500")}
                          style={{ width: `${Math.min(pct, 100)}%` }}
                        />
                      </div>
                      <div className="mt-3 flex justify-end gap-1">
                        <Button variant="outline" size="xs" onClick={() => abrirEditar(c)} data-testid={`botao-editar-cartao-${c.id}`}>
                          <Pencil className="size-3" /> Editar
                        </Button>
                        <Button variant="ghost" size="xs" className="text-red-400 hover:text-red-300" onClick={() => { if (window.confirm(`Excluir o cartão "${c.name}"?`)) excluir.mutate(c.id); }} data-testid={`botao-excluir-cartao-${c.id}`}>
                          <Trash2 className="size-3" /> Excluir
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Modal conta/cartão */}
      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="border-slate-800 bg-card sm:max-w-md" data-testid="modal-conta">
          <DialogHeader>
            <DialogTitle className="font-heading">
              {editando ? "Editar conta" : form.type === "cartao" ? "Novo cartão de crédito" : "Nova conta bancária"}
            </DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-2">
              <Label htmlFor="conta-nome">Nome</Label>
              <Input id="conta-nome" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Ex.: Nubank, Itaú…" data-testid="input-conta-nome" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-2">
                <Label>Tipo</Label>
                <Select value={form.type} onValueChange={(v: string) => setForm({ ...form, type: v as TipoConta })} disabled={!!editando}>
                  <SelectTrigger data-testid="select-conta-tipo">
                    <SelectValue>{(v: string) => (v === "cartao" ? "Cartão de crédito" : "Conta bancária")}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="banco">Conta bancária</SelectItem>
                    <SelectItem value="cartao">Cartão de crédito</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="conta-cor">Cor</Label>
                <input
                  id="conta-cor" type="color" value={form.color}
                  onChange={(e) => setForm({ ...form, color: e.target.value })}
                  className="h-10 w-full cursor-pointer rounded-lg border border-slate-700 bg-transparent"
                  data-testid="input-conta-cor"
                />
              </div>
            </div>
            {form.type === "banco" ? (
              <div className="grid gap-2">
                <Label htmlFor="conta-saldo">Saldo atual (R$)</Label>
                <Input id="conta-saldo" type="number" step="0.01" value={form.balance} onChange={(e) => setForm({ ...form, balance: e.target.value })} data-testid="input-conta-saldo" />
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-2">
                    <Label htmlFor="conta-limite">Limite total (R$)</Label>
                    <Input id="conta-limite" type="number" step="0.01" value={form.credit_limit} onChange={(e) => setForm({ ...form, credit_limit: e.target.value })} data-testid="input-conta-limite" />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="conta-bandeira">Bandeira</Label>
                    <Input id="conta-bandeira" value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} placeholder="Visa, Mastercard…" data-testid="input-conta-bandeira" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-2">
                    <Label htmlFor="conta-fechamento">Dia de fechamento</Label>
                    <Input id="conta-fechamento" type="number" min="1" max="28" value={form.closing_day} onChange={(e) => setForm({ ...form, closing_day: e.target.value })} data-testid="input-conta-fechamento" />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="conta-vencimento">Dia de vencimento</Label>
                    <Input id="conta-vencimento" type="number" min="1" max="28" value={form.due_day} onChange={(e) => setForm({ ...form, due_day: e.target.value })} data-testid="input-conta-vencimento" />
                  </div>
                </div>
              </>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAberto(false)}>Cancelar</Button>
            <Button onClick={() => salvar.mutate()} disabled={salvar.isPending} data-testid="botao-salvar-conta">
              {salvar.isPending ? "Salvando…" : "Salvar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
