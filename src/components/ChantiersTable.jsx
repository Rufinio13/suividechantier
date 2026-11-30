import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { cn } from "@/lib/utils";

export const COULEURS_STATUT_CHANTIER = {
  "En cours": "bg-blue-100 text-blue-800",
  "Planifié": "bg-yellow-100 text-yellow-800",
  "Réceptionné": "bg-green-100 text-green-800",
};

const ORDRE_STATUT = { "En cours": 0, "Planifié": 1, "Réceptionné": 2 };

const nomClient = (c) => `${c.client_prenom || ""} ${c.client_nom || ""}`.trim();
const adresseComplete = (c) =>
  [c.adresse, `${c.codepostal || ""} ${c.ville || ""}`.trim()].filter(Boolean).join(", ");

const COLONNES = [
  { cle: "nom", label: "Nom", tri: (a, b) => (a.nomchantier || "").localeCompare(b.nomchantier || "") },
  { cle: "tel", label: "Tél" },
  { cle: "mail", label: "Mail", tri: (a, b) => (a.client_mail || "").localeCompare(b.client_mail || "") },
  { cle: "adresse", label: "Adresse", tri: (a, b) => (a.ville || "").localeCompare(b.ville || "") || adresseComplete(a).localeCompare(adresseComplete(b)) },
  { cle: "statut", label: "Statut", tri: (a, b) => (ORDRE_STATUT[a.statut] ?? 9) - (ORDRE_STATUT[b.statut] ?? 9) },
];

/** Vue tableau des chantiers (clic sur une ligne = ouvrir le chantier). */
export function ChantiersTable({ chantiers }) {
  const navigate = useNavigate();
  const [tri, setTri] = useState({ cle: "nom", sens: 1 });

  const lignes = useMemo(() => {
    const col = COLONNES.find((c) => c.cle === tri.cle);
    if (!col?.tri) return chantiers;
    return [...chantiers].sort((a, b) => col.tri(a, b) * tri.sens);
  }, [chantiers, tri]);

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
                className={cn("px-3 py-2.5 font-semibold whitespace-nowrap", i === 0 && "sticky left-0 z-10 bg-muted")}
              >
                {col.tri ? (
                  <button type="button" onClick={() => changerTri(col.cle)} className="inline-flex items-center gap-1 hover:text-primary">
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
          </tr>
        </thead>
        <tbody>
          {lignes.map((c) => {
            const client = nomClient(c);
            const adresse = adresseComplete(c);
            return (
              <tr key={c.id} onClick={() => navigate(`/chantiers/${c.id}`)} className="group border-t cursor-pointer hover:bg-muted/40">
                <td className="sticky left-0 z-10 bg-background group-hover:bg-muted px-3 py-2 max-w-[240px]">
                  <div className="font-medium text-primary truncate" title={c.nomchantier}>{c.nomchantier}</div>
                  {client && <div className="text-xs text-muted-foreground truncate" title={client}>{client}</div>}
                </td>
                <td className="px-3 py-2 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                  {c.client_tel ? (
                    <a href={`tel:${c.client_tel.replace(/\s/g, "")}`} className="hover:underline">{c.client_tel}</a>
                  ) : "—"}
                </td>
                <td className="px-3 py-2 max-w-[220px]" onClick={(e) => e.stopPropagation()}>
                  {c.client_mail ? (
                    <a href={`mailto:${c.client_mail}`} className="block truncate hover:underline" title={c.client_mail}>{c.client_mail}</a>
                  ) : "—"}
                </td>
                <td className="px-3 py-2 min-w-[200px] max-w-[320px]">
                  <span className="line-clamp-2" title={adresse}>{adresse || "—"}</span>
                </td>
                <td className="px-3 py-2">
                  <span className={cn("whitespace-nowrap px-2.5 py-1 rounded-full text-xs font-semibold", COULEURS_STATUT_CHANTIER[c.statut] || "bg-gray-100 text-gray-800")}>
                    {c.statut || "N/D"}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
