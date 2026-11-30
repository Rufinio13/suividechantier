import React, { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Edit, Eye, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const STYLES_STATUT = {
  ok: "bg-green-100 text-green-800 border-green-200",
  bientot: "bg-orange-100 text-orange-800 border-orange-200",
  ko: "bg-red-100 text-red-800 border-red-200",
  na: "bg-slate-100 text-slate-600 border-slate-200",
};
const PASTILLE_STATUT = { ok: "bg-green-500", bientot: "bg-orange-500", ko: "bg-red-500", na: "bg-slate-400" };

// Tri des statuts : les problèmes d'abord
const ORDRE_STATUT = { ko: 0, bientot: 1, ok: 2, na: 3 };

export function BadgeAttestation({ etat }) {
  return (
    <span
      title={etat.motif}
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium",
        STYLES_STATUT[etat.statut]
      )}
    >
      <span className={cn("h-2 w-2 rounded-full", PASTILLE_STATUT[etat.statut])} />
      {etat.libelle}
    </span>
  );
}

const comparerEtat = (a, b) =>
  ORDRE_STATUT[a.statut] - ORDRE_STATUT[b.statut] || (a.dateFin || "").localeCompare(b.dateFin || "");

const COLONNES = [
  { cle: "societe", label: "Société", tri: (a, b) => (a.nomsocieteST || "").localeCompare(b.nomsocieteST || "") },
  { cle: "telephone", label: "Tél" },
  { cle: "email", label: "Mail", tri: (a, b) => (a.email || "").localeCompare(b.email || "") },
  { cle: "lots", label: "Lots", tri: (a, b) => (a.assigned_lots?.[0] || "~").localeCompare(b.assigned_lots?.[0] || "~") },
  { cle: "decennale", label: "Décennale", tri: (a, b) => comparerEtat(a.etat.decennale, b.etat.decennale) },
  { cle: "urssaf", label: "URSSAF", tri: (a, b) => comparerEtat(a.etat.urssaf, b.etat.urssaf) },
];

/**
 * Vue tableau des artisans.
 * lignes : artisans enrichis d'un champ `etat` ({ decennale, urssaf } de getEtatAttestations)
 */
export function SousTraitantsTable({ lignes, onOuvrir, onSupprimer, peutSupprimer }) {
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
          {lignesTriees.map((st) => {
            const nomComplet = `${st.PrenomST || ""} ${st.nomST || ""}`.trim();
            const inactif = st.travaille_actuellement === false;
            return (
              <tr
                key={st.id}
                onClick={() => onOuvrir(st)}
                className={cn("group border-t cursor-pointer hover:bg-muted/40", inactif && "text-muted-foreground")}
              >
                <td className="sticky left-0 z-10 bg-background group-hover:bg-muted px-3 py-2 max-w-[220px]">
                  <div className="font-medium truncate" title={st.nomsocieteST}>{st.nomsocieteST}</div>
                  {nomComplet && <div className="text-xs text-muted-foreground truncate">{nomComplet}</div>}
                  {inactif && <div className="text-xs text-muted-foreground italic">Ne travaille plus avec nous</div>}
                </td>
                <td className="px-3 py-2 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                  {st.telephone ? (
                    <a href={`tel:${st.telephone.replace(/\s/g, "")}`} className="hover:underline">{st.telephone}</a>
                  ) : "—"}
                </td>
                <td className="px-3 py-2 max-w-[220px]" onClick={(e) => e.stopPropagation()}>
                  {st.email ? (
                    <a href={`mailto:${st.email}`} className="block truncate hover:underline" title={st.email}>{st.email}</a>
                  ) : "—"}
                </td>
                <td className="px-3 py-2 min-w-[160px]">
                  <div className="flex flex-wrap gap-1">
                    {(st.assigned_lots || []).map((lot) => (
                      <span key={lot} className="rounded-md bg-secondary px-1.5 py-0.5 text-xs">{lot}</span>
                    ))}
                  </div>
                </td>
                <td className="px-3 py-2"><BadgeAttestation etat={st.etat.decennale} /></td>
                <td className="px-3 py-2"><BadgeAttestation etat={st.etat.urssaf} /></td>
                <td className="px-3 py-2" onClick={(e) => e.stopPropagation()}>
                  <div className="flex justify-end gap-1">
                    <Button size="icon" variant="ghost" title="Voir son espace" onClick={() => window.open(`/apercu-artisan/${st.id}`, "_blank")}>
                      <Eye className="h-4 w-4" />
                    </Button>
                    <Button size="icon" variant="ghost" title="Modifier" onClick={() => onOuvrir(st)}>
                      <Edit className="h-4 w-4" />
                    </Button>
                    {peutSupprimer && (
                      <Button size="icon" variant="ghost" title="Supprimer (gérant)" onClick={() => onSupprimer(st)}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
