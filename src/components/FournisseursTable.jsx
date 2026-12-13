import React, { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Edit, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const COLONNES = [
  { cle: "societe", label: "Société", tri: (a, b) => (a.nomsocieteF || "").localeCompare(b.nomsocieteF || "") },
  { cle: "contact", label: "Contact", tri: (a, b) => (a.nomcontact || "~").localeCompare(b.nomcontact || "~") },
  { cle: "telephone", label: "Tél" },
  { cle: "email", label: "Mail", tri: (a, b) => (a.email || "~").localeCompare(b.email || "~") },
  { cle: "adresse", label: "Adresse" },
  { cle: "lots", label: "Lots", tri: (a, b) => (a.assignedlots?.[0] || "~").localeCompare(b.assignedlots?.[0] || "~") },
];

/** Vue tableau des fournisseurs. */
export function FournisseursTable({ lignes, onModifier, onSupprimer }) {
  const [tri, setTri] = useState({ cle: "societe", sens: 1 });

  const lignesTriees = useMemo(() => {
    const col = COLONNES.find((c) => c.cle === tri.cle);
    if (!col?.tri) return lignes;
    return [...lignes].sort((a, b) => col.tri(a, b) * tri.sens);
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
          {lignesTriees.map((f) => (
            <tr
              key={f.id}
              onClick={() => onModifier(f)}
              className="group border-t cursor-pointer hover:bg-muted/40"
            >
              <td className="sticky left-0 z-10 bg-background group-hover:bg-muted px-3 py-2 max-w-[220px]">
                <div className="font-medium truncate" title={f.nomsocieteF}>{f.nomsocieteF}</div>
              </td>
              <td className="px-3 py-2 max-w-[180px]">
                <div className="truncate" title={f.nomcontact}>{f.nomcontact || "—"}</div>
              </td>
              <td className="px-3 py-2 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                {f.telephone ? (
                  <a href={`tel:${f.telephone.replace(/\s/g, "")}`} className="hover:underline">{f.telephone}</a>
                ) : "—"}
              </td>
              <td className="px-3 py-2 max-w-[220px]" onClick={(e) => e.stopPropagation()}>
                {f.email ? (
                  <a href={`mailto:${f.email}`} className="block truncate hover:underline" title={f.email}>{f.email}</a>
                ) : "—"}
              </td>
              <td className="px-3 py-2 max-w-[240px]">
                <div className="truncate" title={f.adresse}>{f.adresse || "—"}</div>
              </td>
              <td className="px-3 py-2 min-w-[160px]">
                <div className="flex flex-wrap gap-1">
                  {(f.assignedlots || []).map((lot) => (
                    <span key={lot} className="rounded-md bg-secondary px-1.5 py-0.5 text-xs">{lot}</span>
                  ))}
                </div>
              </td>
              <td className="px-3 py-2" onClick={(e) => e.stopPropagation()}>
                <div className="flex justify-end gap-1">
                  <Button size="icon" variant="ghost" title="Modifier" onClick={() => onModifier(f)}>
                    <Edit className="h-4 w-4" />
                  </Button>
                  <Button size="icon" variant="ghost" title="Supprimer" onClick={() => onSupprimer(f)}>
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
