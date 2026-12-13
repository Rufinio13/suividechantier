import React, { useMemo, useState } from "react";
import { AlertTriangle, ArrowDown, ArrowUp, ArrowUpDown, Edit, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const COLONNES = [
  { cle: "lot", label: "Lot", tri: (a, b) => (a.lot || "").localeCompare(b.lot || "") },
  { cle: "description", label: "Description" },
  { cle: "artisans", label: "Sous-traitants", tri: (a, b) => a.artisans.length - b.artisans.length },
  { cle: "fournisseurs", label: "Fournisseurs", tri: (a, b) => a.fournisseurs.length - b.fournisseurs.length },
];

function Compteur({ societes, alerte }) {
  const vide = societes.length === 0;
  return (
    <span
      title={vide ? "Aucun" : societes.map((s) => s.nom).join("\n")}
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium",
        vide && alerte ? "bg-orange-100 text-orange-800" : vide ? "bg-slate-100 text-slate-500" : "bg-secondary"
      )}
    >
      {vide && alerte && <AlertTriangle className="h-3 w-3" />}
      {societes.length}
    </span>
  );
}

/**
 * Vue tableau des lots. Un clic sur une ligne ouvre la fiche du lot.
 * lignes : lots enrichis de `artisans` et `fournisseurs` (listes de sociétés)
 */
export function LotsTable({ lignes, onOuvrir, onModifier, onSupprimer }) {
  const [tri, setTri] = useState({ cle: "lot", sens: 1 });

  const lignesTriees = useMemo(() => {
    const col = COLONNES.find((c) => c.cle === tri.cle);
    if (!col?.tri) return lignes;
    return [...lignes].sort((a, b) => col.tri(a, b) * tri.sens || (a.lot || "").localeCompare(b.lot || ""));
  }, [lignes, tri]);

  const changerTri = (cle) =>
    setTri((t) => (t.cle === cle ? { cle, sens: -t.sens } : { cle, sens: 1 }));

  return (
    <div className="overflow-x-auto rounded-xl border bg-background">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-left">
          <tr>
            {COLONNES.map((col, i) => (
              <th
                key={col.cle}
                className={cn(
                  "px-3 py-2.5 font-semibold whitespace-nowrap",
                  i === 0 && "sticky left-0 z-10 bg-muted"
                )}
              >
                {col.tri ? (
                  <button
                    type="button"
                    onClick={() => changerTri(col.cle)}
                    className="inline-flex items-center gap-1 hover:text-primary"
                  >
                    {col.label}
                    {tri.cle === col.cle ? (
                      tri.sens === 1 ? <ArrowUp className="h-3.5 w-3.5" /> : <ArrowDown className="h-3.5 w-3.5" />
                    ) : (
                      <ArrowUpDown className="h-3.5 w-3.5 opacity-40" />
                    )}
                  </button>
                ) : (
                  col.label
                )}
              </th>
            ))}
            <th className="px-3 py-2.5" />
          </tr>
        </thead>
        <tbody>
          {lignesTriees.map((l) => (
            <tr
              key={l.id}
              onClick={() => onOuvrir(l)}
              className="group border-t cursor-pointer hover:bg-muted/40"
            >
              <td className="sticky left-0 z-10 bg-background group-hover:bg-muted px-3 py-2 max-w-[220px]">
                <div className="font-medium truncate" title={l.lot}>{l.lot}</div>
              </td>
              <td className="px-3 py-2 max-w-[420px]">
                <div className="truncate text-muted-foreground" title={l.description}>{l.description || "—"}</div>
              </td>
              <td className="px-3 py-2"><Compteur societes={l.artisans} alerte /></td>
              <td className="px-3 py-2"><Compteur societes={l.fournisseurs} /></td>
              <td className="px-3 py-2" onClick={(e) => e.stopPropagation()}>
                <div className="flex justify-end gap-1">
                  <Button size="icon" variant="ghost" title="Modifier" onClick={() => onModifier(l)}>
                    <Edit className="h-4 w-4" />
                  </Button>
                  <Button size="icon" variant="ghost" title="Supprimer" onClick={() => onSupprimer(l)}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
