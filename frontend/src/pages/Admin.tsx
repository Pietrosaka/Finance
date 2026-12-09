import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Activity, Database, ShieldCheck, Users } from "lucide-react";
import { toast } from "sonner";
import { apiGet, apiPatch } from "@/lib/api";
import type { AdminStats, UsuarioAdmin } from "@/lib/types";
import { formatBRL, mesLabelCurto } from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface UsuariosResposta {
  roles: string[];
  users: UsuarioAdmin[];
}

export default function Admin() {
  const queryClient = useQueryClient();

  const stats = useQuery({ queryKey: ["admin-stats"], queryFn: () => apiGet<AdminStats>("/admin/estatisticas") });
  const usuarios = useQuery({ queryKey: ["admin-usuarios"], queryFn: () => apiGet<UsuariosResposta>("/users") });

  const mudarPapel = useMutation({
    mutationFn: ({ userId, papel }: { userId: string; papel: string }) =>
      apiPatch(`/users/${userId}/role`, { role: papel }),
    onSuccess: () => {
      toast.success("Papel atualizado");
      queryClient.invalidateQueries({ queryKey: ["admin-usuarios"] });
      queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
    },
    onError: () => toast.error("Não foi possível alterar o papel"),
  });

  const s = stats.data;
  const u = usuarios.data;

  const kpis = s ? [
    { titulo: "Usuários", valor: String(s.total_usuarios), icone: Users, cor: "text-sky-400", testid: "admin-kpi-usuarios" },
    { titulo: "Transações", valor: String(s.total_transacoes), icone: Activity, cor: "text-emerald-400", testid: "admin-kpi-transacoes" },
    { titulo: "Volume de receitas", valor: formatBRL(s.total_receitas), icone: Database, cor: "text-emerald-400", testid: "admin-kpi-receitas" },
    { titulo: "Volume de despesas", valor: formatBRL(s.total_despesas), icone: Database, cor: "text-red-400", testid: "admin-kpi-despesas" },
  ] : [];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-mono font-medium uppercase tracking-[0.18em] text-emerald-400">
          Sistema
        </p>
        <h1 className="mt-1 flex items-center gap-2 font-heading text-2xl font-bold tracking-tight text-slate-100 sm:text-3xl">
          <ShieldCheck className="size-6 text-emerald-400" /> Painel Administrativo
        </h1>
      </div>

      {/* KPIs da plataforma */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {!s
          ? Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)
          : kpis.map((k) => (
              <Card key={k.titulo} className="kpi-card border-slate-800 bg-card" data-testid={k.testid}>
                <CardContent className="p-5">
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-slate-400">{k.titulo}</p>
                    <k.icone className={cn("size-4.5", k.cor)} />
                  </div>
                  <p className="valor-financeiro mt-2 text-2xl font-semibold text-slate-50">{k.valor}</p>
                </CardContent>
              </Card>
            ))}
      </div>

      {/* Recursos da plataforma */}
      {s && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Card className="border-slate-800 bg-card" data-testid="admin-kpi-contas">
            <CardContent className="p-4">
              <p className="text-xs text-slate-500">Contas e cartões cadastrados</p>
              <p className="valor-financeiro mt-1 text-xl font-semibold text-slate-100">{s.total_contas}</p>
            </CardContent>
          </Card>
          <Card className="border-slate-800 bg-card" data-testid="admin-kpi-metas">
            <CardContent className="p-4">
              <p className="text-xs text-slate-500">Metas de economia criadas</p>
              <p className="valor-financeiro mt-1 text-xl font-semibold text-slate-100">{s.total_metas}</p>
            </CardContent>
          </Card>
          <Card className="border-slate-800 bg-card" data-testid="admin-kpi-categorias">
            <CardContent className="p-4">
              <p className="text-xs text-slate-500">Categorias personalizadas</p>
              <p className="valor-financeiro mt-1 text-xl font-semibold text-slate-100">{s.total_categorias}</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Usuários */}
      <Card className="border-slate-800 bg-card" data-testid="admin-usuarios-tabela">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center justify-between font-heading text-lg text-slate-100">
            Usuários da plataforma
            {s && (
              <Badge variant="outline" className="border-emerald-500/40 text-emerald-300">
                {s.admins} administrador(es)
              </Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {!u ? (
            <Skeleton className="h-40 w-full" />
          ) : u.users.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">Nenhum usuário registrado ainda.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="border-slate-800">
                  <TableHead>Usuário</TableHead>
                  <TableHead className="hidden sm:table-cell">ID</TableHead>
                  <TableHead className="hidden md:table-cell">Entrou</TableHead>
                  <TableHead className="text-right">Papel</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {u.users.map((p) => (
                  <TableRow key={p.user_id} className="border-slate-800/60" data-testid={`admin-linha-${p.user_id}`}>
                    <TableCell>
                      <p className="font-medium text-slate-200">{p.name || "Usuário"}</p>
                      {p.email && <p className="text-xs text-slate-500">{p.email}</p>}
                    </TableCell>
                    <TableCell className="hidden font-mono text-xs text-slate-500 sm:table-cell">
                      {p.user_id.slice(0, 14)}…
                    </TableCell>
                    <TableCell className="hidden text-slate-400 md:table-cell">
                      {p.created_at ? mesLabelCurto(p.created_at.slice(0, 7)) : "—"}
                    </TableCell>
                    <TableCell className="text-right">
                      <Select
                        value={p.role}
                        onValueChange={(v: string) => mudarPapel.mutate({ userId: p.user_id, papel: v })}
                      >
                        <SelectTrigger size="sm" className="ml-auto w-36" data-testid={`admin-papel-${p.user_id}`}>
                          <SelectValue>{(v: string) => (v === "admin" ? "Administrador" : "Membro")}</SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          {u.roles.map((r) => (
                            <SelectItem key={r} value={r}>
                              {r === "admin" ? "Administrador" : "Membro"}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Top usuários por movimentações */}
      {s && s.top_usuarios.length > 0 && (
        <Card className="border-slate-800 bg-card" data-testid="admin-top-usuarios">
          <CardHeader className="pb-2">
            <CardTitle className="font-heading text-lg text-slate-100">Usuários mais ativos</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {s.top_usuarios.map((t, i) => (
              <div key={t.user_id} className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex size-7 items-center justify-center rounded-full bg-slate-800 text-xs font-bold text-slate-300">
                    {i + 1}
                  </span>
                  <div>
                    <p className="text-sm font-medium text-slate-200">{t.nome}</p>
                    <p className="text-xs text-slate-500">{t.transacoes} movimentações</p>
                  </div>
                </div>
                <p className="valor-financeiro text-sm font-semibold text-slate-300">{formatBRL(t.volume)}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
