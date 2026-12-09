// Formatação pt-BR: moeda, datas e rótulos de mês.

export function formatBRL(valor: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(valor);
}

export function formatBRLCompact(valor: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency", currency: "BRL", notation: "compact", maximumFractionDigits: 1,
  }).format(valor);
}

export function formatPct(valor: number): string {
  return `${valor.toFixed(1).replace(".", ",")}%`;
}

export function formatDate(iso: string): string {
  const [ano, mes, dia] = iso.split("-").map(Number);
  if (!ano || !mes || !dia) return iso;
  return `${String(dia).padStart(2, "0")}/${String(mes).padStart(2, "0")}/${ano}`;
}

export function formatDataLonga(iso: string): string {
  const d = new Date(`${iso}T12:00:00`);
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" });
}

export function mesLabel(anoMes: string): string {
  const [ano, mes] = anoMes.split("-").map(Number);
  const rotulos = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  return `${rotulos[mes - 1]}/${String(ano).slice(2)}`;
}

export function mesLabelCurto(anoMes: string): string {
  const [ano, mes] = anoMes.split("-").map(Number);
  const rotulos = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
  return `${rotulos[mes - 1]} ${ano}`;
}

export const ROTULO_PAGAMENTO: Record<string, string> = {
  pix: "Pix",
  credito: "Cartão de crédito",
  debito: "Cartão de débito",
  dinheiro: "Dinheiro",
  transferencia: "Transferência",
  boleto: "Boleto",
};

export const LABELS_PAGAMENTO = Object.entries(ROTULO_PAGAMENTO).map(([value, label]) => ({ value, label }));

export function hojeISO(): string {
  // A data exibida em formulários é só o padrão inicial; a referência oficial é o servidor.
  const agora = new Date();
  return `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, "0")}-${String(agora.getDate()).padStart(2, "0")}`;
}

export function mesAtualISO(): string {
  const agora = new Date();
  return `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, "0")}`;
}
