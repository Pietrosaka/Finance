import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Filter, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api";
import type {
  Account, Category, Transaction, TipoCategoria, TipoTransacao,
} from "@/lib/types";
import { LABELS_PAGAMENTO, ROTULO_PAGAMENTO, formatBRL, formatDate, hojeISO, mesAtualISO } from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import TransactionDialog from "@/components/transactions/TransactionDialog";

const CORES_CATEGORIA = ["#EF4444", "#F59E0B", "#3B82F6", "#10B981", "#8B5CF6", "#EC4899", "#06B6D4", "#F97316"];

export default function Transacoes() {
  const queryClient = useQueryClient();
  const [aba, setAba] = useState("movimentacoes");

  // Filtros do histórico
  const [mes, setMes] = useState(mesAtualISO());
  const [tipo, setTipo] = useState("todos");
  const [categoriaId, setCategoriaId] = useState("");
  const [contaId, setContaId] = useState("");
  const [busca, setBusca] = useState("");

  // Modal de transação
  const [dialogAberto, setDialogAberto] = useState(false);
  const [editando, setEditando] = useState<Transaction | null>(null);

  // Modal de categoria
  const [catAberta, setCatAberta] = useState(false);
  const [catEditando, setCatEditando] = useState<Category | null>(null);
  const [catNome, setCatNome] = useState("");
  const [catKind, setCatKind] = useState<TipoCategoria>("despesa");
  const [catCor, setCatCor] = useState("#EF4444");
  const [catIcone, setCatIcone] = useState("");

  const categorias = useQuery({ queryKey: ["categorias"], queryFn: () => apiGet<Category[]>("/categorias") });
  const contas = useQuery({ queryKey: ["contas"], queryFn: () => apiGet<Account[]>("/contas") });

  const filtros = useMemo(() => {
    const params = new URLSearchParams();
    if (mes) params.set("mes", mes);
    if (tipo && tipo !== "todos") params.set("tipo", tipo);
    if (categoriaId) params.set("categoria_id", categoriaId);
    if (contaId) params.set("conta_id", contaId);
    if (busca.trim()) params.set("q", busca.trim());
    return params.toString();
  }, [mes, tipo, categoriaId, contaId, busca]);

  const transacoes = useQuery({
    queryKey: ["transacoes", filtros],
    queryFn: () => apiGet<Transaction[]>(`/transacoes${filtros ? `?${filtros}` : ""}`),
  });

  const lista = transacoes.data ?? [];
  const resumo = useMemo(() => {
    let receitas = 0, despesas = 0;
    for (const t of lista) {
      if (t.type === "receita") receitas += t.amount;
      else despesas += t.amount;
    }
    return { receitas, despesas, saldo: receitas - despesas };
  }, [lista]);

  const excluir = useMutation({
    mutationFn: (id: string) => apiDelete(`/transacoes/${id}`),
    onSuccess: () => {
      toast.success("Transação excluída");
      queryClient.invalidateQueries({ queryKey: ["transacoes"] });
      queryClient.invalidateQueries({ queryKey: ["painel"] });
      queryClient.invalidateQueries({ queryKey: ["contas"] });
    },
    onError: () => toast.error("Não foi possível excluir a transação"),
  });

  const salvarCategoria = useMutation({
    mutationFn: async () => {
      if (!catNome.trim()) throw new Error("Informe o nome da categoria");
      const corpo = { name: catNome.trim(), kind: catKind, color: catCor, icon: catIcone.trim() || "🏷️" };
      if (catEditando) return apiPatch<Category>(`/categorias/${catEditando.id}`, corpo);
      return apiPost<Category>("/categorias", corpo);
    },
    onSuccess: () => {
      toast.success(catEditando ? "Categoria atualizada!" : "Categoria criada!");
      setCatAberta(false);
      queryClient.invalidateQueries({ queryKey: ["categorias"] });
    },
    onError: (erro: Error) => toast.error(erro.message),
  });

  const excluirCategoria = useMutation({
    mutationFn: (id: string) => apiDelete(`/categorias/${id}`),
    onSuccess: () => {
      toast.success("Categoria excluída");
      queryClient.invalidateQueries({ queryKey: ["categorias"] });
    },
    onError: () => toast.error("Não foi possível excluir a categoria"),
  });

  const abrirNovaCategoria = () => {
    setCatEditando(null);
    setCatNome("");
    setCatKind("despesa");
    setCatCor(CORES_CATEGORIA[Math.floor(Math.random() * CORES_CATEGORIA.length)]);
    setCatIcone("🏷️");
    setCatAberta(true);
  };

  const abrirEditarCategoria = (c: Category) => {
    setCatEditando(c);
    setCatNome(c.name);
    setCatKind(c.kind);
    setCatCor(c.color);
    setCatIcone(c.icon);
    setCatAberta(true);
  };

  const nomeCategoria = (id: string) => categorias.data?.find((c) => c.id === id);
  const nomeConta = (id: string) => contas.data?.find((c) => c.id === id);

  const temFiltroAtivo = !!(mes || tipo || categoriaId || contaId || busca.trim());

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-mono font-medium uppercase tracking-[0.18em] text-emerald-400">
            Histórico
          </p>
          <h1 className="mt-1 font-heading text-2xl font-bold tracking-tight text-slate-100 sm:text-3xl">
            Transações
          </h1>
        </div>
        <Button
          onClick={() => { setEditando(null); setDialogAberto(true); }}
          data-testid="botao-nova-transacao"
        >
          <Plus className="size-4" /> Nova transação
        </Button>
      </div>

      <Tabs value={aba} onValueChange={setAba}>
        <TabsList data-testid="abas-transacoes">
          <TabsTrigger value="movimentacoes">Movimentações</TabsTrigger>
          <TabsTrigger value="categorias">Categorias</TabsTrigger>
        </TabsList>

        {/* ===== Aba Movimentações ===== */}
        <TabsContent value="movimentacoes" className="space-y-4">
          {/* Filtros */}
          <Card className="border-slate-800 bg-card" data-testid="filtros-transacoes">
            <CardContent className="flex flex-wrap items-end gap-3 p-4">
              <div className="grid gap-1.5">
                <Label htmlFor="filtro-mes" className="text-xs text-slate-400">Mês</Label>
                <Input
                  id="filtro-mes" type="month" value={mes}
                  onChange={(e) => setMes(e.target.value)}
                  className="w-40" data-testid="filtro-mes"
                />
              </div>
              <div className="grid gap-1.5">
                <Label className="text-xs text-slate-400">Tipo</Label>
                <Select value={tipo} onValueChange={(v: string) => setTipo(v)}>
                  <SelectTrigger className="w-36" data-testid="filtro-tipo">
                    <SelectValue>{(v: string) => (v === "receita" ? "Receitas" : v === "despesa" ? "Despesas" : "Todos")}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todos">Todos</SelectItem>
                    <SelectItem value="receita">Receitas</SelectItem>
                    <SelectItem value="despesa">Despesas</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label className="text-xs text-slate-400">Categoria</Label>
                <Select value={categoriaId || "todas"} onValueChange={(v: string) => setCategoriaId(v === "todas" ? "" : v)}>
                  <SelectTrigger className="w-44" data-testid="filtro-categoria">
                    <SelectValue>
                      {(v: string) => categorias.data?.find((c) => c.id === v)?.name ?? "Todas"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todas">Todas</SelectItem>
                    {(categorias.data ?? []).map((c) => (
                      <SelectItem key={c.id} value={c.id}>{c.icon} {c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label className="text-xs text-slate-400">Conta</Label>
                <Select value={contaId || "todas"} onValueChange={(v: string) => setContaId(v === "todas" ? "" : v)}>
                  <SelectTrigger className="w-40" data-testid="filtro-conta">
                    <SelectValue>
                      {(v: string) => contas.data?.find((c) => c.id === v)?.name ?? "Todas"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todas">Todas</SelectItem>
                    {(contas.data ?? []).map((c) => (
                      <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid min-w-48 flex-1 gap-1.5">
                <Label htmlFor="filtro-busca" className="text-xs text-slate-400">Pesquisar</Label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-500" />
                  <Input
                    id="filtro-busca" value={busca}
                    onChange={(e) => setBusca(e.target.value)}
                    placeholder="Buscar por descrição…" className="pl-9"
                    data-testid="filtro-busca"
                  />
                </div>
              </div>
              {temFiltroAtivo && (
                <Button variant="ghost" size="icon" onClick={() => { setMes(""); setTipo(""); setCategoriaId(""); setContaId(""); setBusca(""); }} data-testid="filtro-limpar">
                  <X className="size-4" />
                </Button>
              )}
            </CardContent>
          </Card>

          {/* Resumo dos resultados */}
          <div className="grid grid-cols-3 gap-4">
            <Card className="border-slate-800 bg-card" data-testid="resumo-filtro-receitas">
              <CardContent className="p-4">
                <p className="text-xs text-slate-500">Receitas filtradas</p>
                <p className="valor-financeiro mt-1 text-lg font-semibold text-emerald-400">{formatBRL(resumo.receitas)}</p>
              </CardContent>
            </Card>
            <Card className="border-slate-800 bg-card" data-testid="resumo-filtro-despesas">
              <CardContent className="p-4">
                <p className="text-xs text-slate-500">Despesas filtradas</p>
                <p className="valor-financeiro mt-1 text-lg font-semibold text-red-400">{formatBRL(resumo.despesas)}</p>
              </CardContent>
            </Card>
            <Card className="border-slate-800 bg-card" data-testid="resumo-filtro-saldo">
              <CardContent className="p-4">
                <p className="text-xs text-slate-500">Saldo do período</p>
                <p className={cn("valor-financeiro mt-1 text-lg font-semibold", resumo.saldo >= 0 ? "text-sky-400" : "text-red-400")}>
                  {formatBRL(resumo.saldo)}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Tabela */}
          <Card className="border-slate-800 bg-card" data-testid="tabela-transacoes">
            <Table>
              <TableHeader>
                <TableRow className="border-slate-800">
                  <TableHead>Data</TableHead>
                  <TableHead>Descrição</TableHead>
                  <TableHead className="hidden md:table-cell">Categoria</TableHead>
                  <TableHead className="hidden md:table-cell">Conta</TableHead>
                  <TableHead className="hidden lg:table-cell">Pagamento</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                  <TableHead className="w-20 text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {transacoes.isLoading ? (
                  <TableRow>
                    <TableCell colSpan={8} className="py-8 text-center text-slate-500">Carregando…</TableCell>
                  </TableRow>
                ) : lista.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="py-8 text-center text-slate-500" data-testid="transacoes-vazio">
                      Nenhuma transação encontrada com esses filtros.
                    </TableCell>
                  </TableRow>
                ) : (
                  lista.map((t) => {
                    const cat = nomeCategoria(t.category_id);
                    const conta = nomeConta(t.account_id);
                    return (
                      <TableRow key={t.id} className="border-slate-800/60" data-testid={`linha-transacao-${t.id}`}>
                        <TableCell className="whitespace-nowrap text-slate-400">{formatDate(t.date)}</TableCell>
                        <TableCell className="max-w-52 truncate font-medium text-slate-200">{t.description}</TableCell>
                        <TableCell className="hidden md:table-cell">
                          {cat ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs" style={{ backgroundColor: `${cat.color}22`, color: cat.color }}>
                              {cat.icon} {cat.name}
                            </span>
                          ) : (
                            <span className="text-xs text-slate-600">—</span>
                          )}
                        </TableCell>
                        <TableCell className="hidden text-slate-400 md:table-cell">{conta?.name ?? "—"}</TableCell>
                        <TableCell className="hidden text-slate-400 lg:table-cell">{ROTULO_PAGAMENTO[t.payment_method]}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className={t.status === "pago" ? "border-emerald-500/40 text-emerald-300" : "border-amber-500/40 text-amber-300"}>
                            {t.status === "pago" ? "Pago" : "Pendente"}
                          </Badge>
                        </TableCell>
                        <TableCell className={cn("valor-financeiro text-right font-semibold", t.type === "receita" ? "text-emerald-400" : "text-red-400")}>
                          {t.type === "receita" ? "+" : "−"}{formatBRL(t.amount)}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button variant="ghost" size="icon-xs" onClick={() => { setEditando(t); setDialogAberto(true); }} data-testid={`botao-editar-${t.id}`}>
                              <Pencil className="size-3.5" />
                            </Button>
                            <Button variant="ghost" size="icon-xs" className="text-red-400 hover:text-red-300" onClick={() => { if (window.confirm("Excluir esta transação?")) excluir.mutate(t.id); }} data-testid={`botao-excluir-${t.id}`}>
                              <Trash2 className="size-3.5" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        {/* ===== Aba Categorias ===== */}
        <TabsContent value="categorias" className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-400">
              Organize seus gastos com categorias personalizadas — cor, ícone e tipo.
            </p>
            <Button onClick={abrirNovaCategoria} data-testid="botao-nova-categoria">
              <Plus className="size-4" /> Nova categoria
            </Button>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {(categorias.data ?? []).map((c) => (
              <Card key={c.id} className="border-slate-800 bg-card" data-testid={`categoria-card-${c.name.toLowerCase().replace(/\s/g, "-")}`}>
                <CardContent className="flex items-center justify-between p-4">
                  <div className="flex items-center gap-3">
                    <div className="flex size-10 items-center justify-center rounded-lg text-lg" style={{ backgroundColor: `${c.color}22` }}>
                      {c.icon || "🏷️"}
                    </div>
                    <div>
                      <p className="font-medium text-slate-200">{c.name}</p>
                      <p className="text-xs text-slate-500">{c.kind === "receita" ? "Receita" : "Despesa"}</p>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon-xs" onClick={() => abrirEditarCategoria(c)} data-testid={`botao-editar-categoria-${c.id}`}>
                      <Pencil className="size-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon-xs" className="text-red-400 hover:text-red-300" onClick={() => { if (window.confirm(`Excluir a categoria "${c.name}"?`)) excluirCategoria.mutate(c.id); }} data-testid={`botao-excluir-categoria-${c.id}`}>
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>

      {/* Modal de transação */}
      <TransactionDialog open={dialogAberto} onOpenChange={setDialogAberto} inicial={editando} />

      {/* Modal de categoria */}
      <Dialog open={catAberta} onOpenChange={setCatAberta}>
        <DialogContent className="border-slate-800 bg-card sm:max-w-md" data-testid="modal-categoria">
          <DialogHeader>
            <DialogTitle className="font-heading">{catEditando ? "Editar categoria" : "Nova categoria"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-2">
              <Label htmlFor="cat-nome">Nome</Label>
              <Input id="cat-nome" value={catNome} onChange={(e) => setCatNome(e.target.value)} placeholder="Ex.: Viagens, Pets…" data-testid="input-categoria-nome" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-2">
                <Label>Tipo</Label>
                <Select value={catKind} onValueChange={(v: string) => setCatKind(v as TipoCategoria)}>
                  <SelectTrigger data-testid="select-categoria-tipo">
                    <SelectValue>{(v: string) => (v === "receita" ? "Receita" : "Despesa")}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="despesa">Despesa</SelectItem>
                    <SelectItem value="receita">Receita</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="cat-icone">Ícone (emoji)</Label>
                <Input id="cat-icone" value={catIcone} onChange={(e) => setCatIcone(e.target.value)} maxLength={4} data-testid="input-categoria-icone" />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="cat-cor">Cor</Label>
              <input
                id="cat-cor" type="color" value={catCor}
                onChange={(e) => setCatCor(e.target.value)}
                className="h-10 w-20 cursor-pointer rounded-lg border border-slate-700 bg-transparent"
                data-testid="input-categoria-cor"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCatAberta(false)}>Cancelar</Button>
            <Button onClick={() => salvarCategoria.mutate()} disabled={salvarCategoria.isPending} data-testid="botao-salvar-categoria">
              {salvarCategoria.isPending ? "Salvando…" : "Salvar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
