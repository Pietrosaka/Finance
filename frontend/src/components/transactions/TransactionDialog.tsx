import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiGet, apiPatch, apiPost } from "@/lib/api";
import type {
  Account, Category, FormaPagamento, StatusTransacao, Transaction, TipoTransacao,
} from "@/lib/types";
import { LABELS_PAGAMENTO, hojeISO } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  inicial?: Transaction | null;
  tipoInicial?: TipoTransacao;
}

export default function TransactionDialog({ open, onOpenChange, inicial, tipoInicial = "despesa" }: Props) {
  const queryClient = useQueryClient();
  const [tipo, setTipo] = useState<TipoTransacao>(tipoInicial);
  const [descricao, setDescricao] = useState("");
  const [valor, setValor] = useState("");
  const [data, setData] = useState(hojeISO());
  const [categoriaId, setCategoriaId] = useState("");
  const [contaId, setContaId] = useState("");
  const [pagamento, setPagamento] = useState<FormaPagamento>("pix");
  const [status, setStatus] = useState<StatusTransacao>("pago");
  const [notas, setNotas] = useState("");

  const categorias = useQuery({
    queryKey: ["categorias"],
    queryFn: () => apiGet<Category[]>("/categorias"),
    enabled: open,
  });
  const contas = useQuery({
    queryKey: ["contas"],
    queryFn: () => apiGet<Account[]>("/contas"),
    enabled: open,
  });

  useEffect(() => {
    if (!open) return;
    if (inicial) {
      setTipo(inicial.type);
      setDescricao(inicial.description);
      setValor(String(inicial.amount));
      setData(inicial.date);
      setCategoriaId(inicial.category_id);
      setContaId(inicial.account_id);
      setPagamento(inicial.payment_method);
      setStatus(inicial.status);
      setNotas(inicial.notes);
    } else {
      setTipo(tipoInicial);
      setDescricao("");
      setValor("");
      setData(hojeISO());
      setCategoriaId("");
      setContaId("");
      setPagamento(tipoInicial === "despesa" ? "pix" : "transferencia");
      setStatus("pago");
      setNotas("");
    }
  }, [open, inicial, tipoInicial]);

  const categoriasFiltradas = (categorias.data ?? []).filter((c) => c.kind === tipo);
  const semCategoria = categoriasFiltradas.length === 0;

  const salvar = useMutation({
    mutationFn: async () => {
      const amount = Number(valor.replace(",", "."));
      if (!descricao.trim()) throw new Error("Informe a descrição");
      if (!Number.isFinite(amount) || amount <= 0) throw new Error("Informe um valor maior que zero");
      const corpo = {
        description: descricao.trim(),
        amount,
        type: tipo,
        date: data,
        category_id: categoriaId,
        account_id: contaId,
        payment_method: pagamento,
        status,
        notes: notas,
      };
      if (inicial) return apiPatch<Transaction>(`/transacoes/${inicial.id}`, corpo);
      return apiPost<Transaction>("/transacoes", corpo);
    },
    onSuccess: () => {
      toast.success(inicial ? "Transação atualizada!" : "Transação lançada com sucesso!");
      queryClient.invalidateQueries({ queryKey: ["transacoes"] });
      queryClient.invalidateQueries({ queryKey: ["painel"] });
      queryClient.invalidateQueries({ queryKey: ["contas"] });
      queryClient.invalidateQueries({ queryKey: ["orcamentos"] });
      queryClient.invalidateQueries({ queryKey: ["relatorio"] });
      onOpenChange(false);
    },
    onError: (erro: Error) => toast.error(erro.message || "Não foi possível salvar a transação"),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92svh] overflow-y-auto border-slate-800 bg-card sm:max-w-lg" data-testid="modal-transacao">
        <DialogHeader>
          <DialogTitle className="font-heading">
            {inicial ? "Editar transação" : tipo === "receita" ? "Nova receita" : "Nova despesa"}
          </DialogTitle>
          <DialogDescription>
            {tipo === "receita"
              ? "Registre uma entrada de dinheiro na sua conta."
              : "Registre um gasto e mantenha seu orçamento sob controle."}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-2">
          {/* Tipo */}
          <div className="grid grid-cols-2 gap-2" data-testid="seletor-tipo">
            {(["receita", "despesa"] as const).map((t) => (
              <button
                key={t}
                type="button"
                disabled={!!inicial}
                onClick={() => {
                  setTipo(t);
                  if (!semCategoria) setCategoriaId("");
                }}
                className={cn(
                  "rounded-lg border px-4 py-2.5 text-sm font-semibold capitalize transition-colors disabled:opacity-50",
                  tipo === t
                    ? t === "receita"
                      ? "border-emerald-500 bg-emerald-500/15 text-emerald-300"
                      : "border-red-500 bg-red-500/15 text-red-300"
                    : "border-slate-700 text-slate-400 hover:border-slate-500",
                )}
                data-testid={`tipo-${t}`}
              >
                {t === "receita" ? "Receita" : "Despesa"}
              </button>
            ))}
          </div>

          <div className="grid gap-2">
            <Label htmlFor="tx-descricao">Descrição</Label>
            <Input
              id="tx-descricao"
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="Ex.: Supermercado, Salário, Aluguel…"
              data-testid="input-descricao"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="tx-valor">Valor (R$)</Label>
              <Input
                id="tx-valor"
                type="number"
                min="0.01"
                step="0.01"
                inputMode="decimal"
                value={valor}
                onChange={(e) => setValor(e.target.value)}
                placeholder="0,00"
                data-testid="input-valor"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="tx-data">Data</Label>
              <Input
                id="tx-data"
                type="date"
                value={data}
                onChange={(e) => setData(e.target.value)}
                data-testid="input-data"
              />
            </div>
          </div>

          <div className="grid gap-2">
            <Label>Categoria</Label>
            <Select value={categoriaId} onValueChange={(v: string) => setCategoriaId(v)}>
              <SelectTrigger data-testid="select-categoria">
                <SelectValue>
                  {(v: string) => categoriasFiltradas.find((c) => c.id === v)?.name || "Sem categoria"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent data-testid="select-categoria-conteudo">
                {semCategoria && (
                  <p className="px-3 py-2 text-xs text-slate-500">
                    Nenhuma categoria deste tipo — crie uma na aba Transações.
                  </p>
                )}
                {categoriasFiltradas.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.icon} {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-2">
            <Label>Conta ou cartão</Label>
            <Select value={contaId} onValueChange={(v: string) => setContaId(v)}>
              <SelectTrigger data-testid="select-conta">
                <SelectValue>
                  {(v: string) => contas.data?.find((c) => c.id === v)?.name || "Selecione…"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent data-testid="select-conta-conteudo">
                {(contas.data ?? []).map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name} {c.type === "cartao" ? "(cartão)" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label>Forma de pagamento</Label>
              <Select value={pagamento} onValueChange={(v: string) => setPagamento(v as FormaPagamento)}>
                <SelectTrigger data-testid="select-pagamento">
                  <SelectValue>{(v: string) => LABELS_PAGAMENTO.find((p) => p.value === v)?.label ?? v}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {LABELS_PAGAMENTO.map((p) => (
                    <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label>Status</Label>
              <Select value={status} onValueChange={(v: string) => setStatus(v as StatusTransacao)}>
                <SelectTrigger data-testid="select-status">
                  <SelectValue>{(v: string) => (v === "pago" ? "Pago" : "Pendente")}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pago">Pago</SelectItem>
                  <SelectItem value="pendente">Pendente</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="tx-notas">Observações (opcional)</Label>
            <Textarea
              id="tx-notas"
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              placeholder="Detalhes adicionais…"
              rows={2}
              data-testid="input-notas"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} data-testid="botao-cancelar-transacao">
            Cancelar
          </Button>
          <Button
            onClick={() => salvar.mutate()}
            disabled={salvar.isPending}
            className={tipo === "receita" ? "bg-emerald-500 text-emerald-950 hover:bg-emerald-400" : "bg-red-500 text-red-50 hover:bg-red-400"}
            data-testid="botao-salvar-transacao"
          >
            {salvar.isPending ? "Salvando…" : inicial ? "Salvar alterações" : "Lançar transação"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
