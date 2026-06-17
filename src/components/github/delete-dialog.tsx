"use client";

import * as React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Trash2,
  XCircle,
} from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { DeleteResult, DeleteTarget } from "@/lib/github-types";

type Phase = "confirm" | "deleting" | "results";

interface DeleteDialogProps {
  open: boolean;
  phase: Phase;
  targets: DeleteTarget[];
  results: DeleteResult[];
  onConfirm: () => void;
  onClose: () => void;
}

export function DeleteDialog({
  open,
  phase,
  targets,
  results,
  onConfirm,
  onClose,
}: DeleteDialogProps) {
  const successCount = results.filter((r) => r.ok).length;
  const failCount = results.length - successCount;
  const deleting = phase === "deleting";

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o && !deleting) onClose();
      }}
    >
      <DialogContent
        showCloseButton={phase !== "deleting"}
        className="sm:max-w-lg"
        onEscapeKeyDown={(e) => {
          if (deleting) e.preventDefault();
        }}
        onPointerDownOutside={(e) => {
          if (deleting) e.preventDefault();
        }}
      >
        {phase === "confirm" && (
          <>
            <DialogHeader>
              <div className="mx-auto mb-1 flex size-12 items-center justify-center rounded-full bg-destructive/10">
                <AlertTriangle className="size-6 text-destructive" />
              </div>
              <DialogTitle className="text-center">
                Eliminar {targets.length}{" "}
                {targets.length === 1 ? "repositorio" : "repositorios"}
              </DialogTitle>
              <DialogDescription className="text-center">
                Esta acción es <strong>permanente e irreversible</strong>. Los
                repositorios, issues, PRs y stars se perderán. Escribe-verifica
                antes de continuar.
              </DialogDescription>
            </DialogHeader>

            <div className="max-h-56 overflow-y-auto rounded-lg border border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900/40">
              <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {targets.map((t) => (
                  <li
                    key={t.fullName}
                    className="flex items-center gap-2 px-3 py-2 font-mono text-xs"
                  >
                    <Trash2 className="size-3.5 shrink-0 text-muted-foreground" />
                    <span className="truncate">{t.fullName}</span>
                  </li>
                ))}
              </ul>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={onClose} disabled={deleting}>
                Cancelar
              </Button>
              <Button variant="destructive" onClick={onConfirm}>
                <Trash2 className="size-4" />
                Sí, eliminar todo
              </Button>
            </DialogFooter>
          </>
        )}

        {phase === "deleting" && (
          <>
            <DialogHeader>
              <div className="mx-auto mb-1 flex size-12 items-center justify-center rounded-full bg-destructive/10">
                <Loader2 className="size-6 animate-spin text-destructive" />
              </div>
              <DialogTitle className="text-center">Eliminando…</DialogTitle>
              <DialogDescription className="text-center">
                No cierres esta ventana. GitHub está procesando las
                solicitudes una por una.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-2">
              <p className="text-center text-xs text-muted-foreground">
                Procesando {targets.length}{" "}
                {targets.length === 1 ? "repositorio" : "repositorios"}…
              </p>
            </div>
          </>
        )}

        {phase === "results" && (
          <>
            <DialogHeader>
              <div
                className={cn(
                  "mx-auto mb-1 flex size-12 items-center justify-center rounded-full",
                  failCount > 0
                    ? "bg-amber-100 dark:bg-amber-950/40"
                    : "bg-emerald-100 dark:bg-emerald-950/40"
                )}
              >
                {failCount > 0 ? (
                  <AlertTriangle className="size-6 text-amber-600 dark:text-amber-400" />
                ) : (
                  <CheckCircle2 className="size-6 text-emerald-600 dark:text-emerald-400" />
                )}
              </div>
              <DialogTitle className="text-center">
                {failCount === 0
                  ? "¡Listo! Todo eliminado"
                  : `${successCount} de ${results.length} eliminados`}
              </DialogTitle>
              <DialogDescription className="text-center">
                {failCount === 0
                  ? "Los repositorios seleccionados fueron eliminados permanentemente."
                  : "Algunos repositorios no pudieron eliminarse. Revisa el detalle."}
              </DialogDescription>
            </DialogHeader>

            {failCount > 0 && (
              <div className="max-h-56 overflow-y-auto rounded-lg border border-amber-200 bg-amber-50 dark:border-amber-900/40 dark:bg-amber-950/20">
                <ul className="divide-y divide-amber-200 dark:divide-amber-900/40">
                  {results
                    .filter((r) => !r.ok)
                    .map((r) => (
                      <li
                        key={r.fullName}
                        className="flex items-start gap-2 px-3 py-2 text-xs"
                      >
                        <XCircle className="mt-0.5 size-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                        <div className="min-w-0">
                          <p className="truncate font-mono">{r.fullName}</p>
                          <p className="text-muted-foreground">
                            {translateError(r.error)}
                          </p>
                        </div>
                      </li>
                    ))}
                </ul>
              </div>
            )}

            <DialogFooter>
              <Button onClick={onClose}>Cerrar</Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function translateError(err?: string): string {
  if (!err) return "Error desconocido.";
  if (err === "GITHUB_403") {
    return "Permiso denegado. Verifica que el token tenga el scope 'delete_repo'.";
  }
  if (err === "GITHUB_404") {
    return "No encontrado. Puede que ya haya sido eliminado.";
  }
  if (err === "GITHUB_401") {
    return "Token inválido o expirado.";
  }
  if (err === "GITHUB_RATE_LIMIT") {
    return "Límite de solicitudes alcanzado. Reintenta más tarde.";
  }
  return err;
}
