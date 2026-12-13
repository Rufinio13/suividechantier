import React, { useMemo, useState } from "react";
import { differenceInCalendarDays, format, parseISO } from "date-fns";
import { Archive, ArchiveRestore, ArrowDown, ArrowUp, ArrowUpDown, Edit, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { parseTaches } from "@/components/taches/TachesInline.jsx";

export const SEUIL_PROCHE_JOURS = 7;

/**
 * Échéance d'un SAV par rapport à sa date prévisionnelle.
 * Un SAV non validé reste en retard même si l'artisan a terminé.
 * Renvoie { niveau: "retard" | "proche" | "nonplanifie" | "normal" | null, jours }
 */
export function getEcheanceSAV(sav, aujourdhui = new Date()) {
  if (sav.archive || sav.constructeur_valide) return { niveau: null, jours: null };
  if (!sav.datePrevisionnelle) return { niveau: "nonplanifie", jours: null };
  let jours;
  try { jours = differenceInCalendarDays(parseISO(sav.datePrevisionnelle), aujourdhui); } catch { return { niveau: null, jours: null }; }
  if (jours < 0) return { niveau: "retard", jours: -jours };
  if (jours <= SEUIL_PROCHE_JOURS) return { niveau: "proche", jours };
  return { niveau: "normal", jours };
}

/** Statut affiché : Validé / Terminé par l'artisan / En cours / Archivé */
export function getStatutSAV(sav) {
  if (sav.archive) return { cle: "archive", libelle: "Archivé", style: "bg-slate-100 text-slate-600 border-slate-200", ordre: 3 };
  if (sav.constructeur_valide) return { cle: "valide", libelle: "Validé", style: "bg-green-100 text-green-800 border-green-200", ordre: 2 };
  if (sav.artisan_termine) return { cle: "termine", libelle: "Terminé par l'artisan", style: "bg-yellow-100 text-yellow-800 border-yellow-300", ordre: 1 };
  return { cle: "encours", libelle: "En cours", style: "bg-blue-100 text-blue-800 border-blue-200", ordre: 0 };
}

const dateCourte = (d) => { try { return format(parseISO(d), "dd/MM/yyyy"); } catch { return null; } };
const comparerDates = (a, b) => (a || "9999").localeCompare(b || "9999");

function CelluleEcheance({ sav, echeance }) {
  const date = sav.datePrevisionnelle ? dateCourte(sav.datePrevisionnelle) : null;
  if (echeance.niveau === "nonplanifie") {
    return <span className="text-xs italic text-muted-foreground">Non planifiée</span>;
  }
  if (!date) return <span className="text-muted-foreground">—</span>;
  if (echeance.niveau === "retard") {
    return (
      <div className="flex flex-col">
        <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-red-200 bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-800">
          <span className="h-2 w-2 rounded-full bg-red-500" />{date}
        </span>
        <span className="mt-0.5 text-xs font-medium text-red-700">Retard {echeance.jours} j</span>
      </div>
    );
  }
  if (echeance.niveau === "proche") {
    return (
      <div className="flex flex-col">
        <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-orange-200 bg-orange-100 px-2.5 py-0.5 text-xs font-semibold text-orange-800">
          <span className="h-2 w-2 rounded-full bg-orange-500" />{date}
        </span>
        <span className="mt-0.5 text-xs text-orange-700">
          {echeance.jours === 0 ? "Aujourd'hui" : `Dans ${echeance.jours} j`}
        </span>
      </div>
    );
  }
  return <span className="whitespace-nowrap">{date}</span>;
}

function Progression({ coches, total }) {
  if (total === 0) return <span className="text-muted-foreground">—</span>;
  const pct = Math.round((coches / total) * 100);
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-14 overflow-hidden rounded-full bg-slate-200">
        <div className={cn("h-full rounded-full", pct === 100 ? "bg-green-500" : "bg-blue-500")} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs tabular-nums text-muted-foreground">{coches}/{total}</span>
    </div>
  );
}

/**
 * Vue tableau des SAV. Un clic sur une ligne ouvre le détail.
 * lignes : SAV dans l'ordre par défaut (retards d'abord)
 */
export function SAVTable({ lignes, getArtisanNom, onOuvrir, onModifier, onArchiver, onSupprimer }) {
  const [tri, setTri] = useState(null); // null = ordre par défaut

  const enrichies = useMemo(() => {
    const aujourdhui = new Date();
    return lignes.map((sav) => {
      const taches = parseTaches(sav.description);
      return {
        sav,
        echeance: getEcheanceSAV(sav, aujourdhui),
        statut: getStatutSAV(sav),
        artisan: getArtisanNom(sav.soustraitant_id) || "",
        coches: taches.filter((t) => t.checked).length,
        total: taches.length,
      };
    });
  }, [lignes, getArtisanNom]);

  const COLONNES = [
    { cle: "client", label: "Client", tri: (a, b) => (a.sav.nomClient || "").localeCompare(b.sav.nomClient || "") },
    { cle: "ouverture", label: "Ouvert le", tri: (a, b) => comparerDates(a.sav.dateOuverture, b.sav.dateOuverture) },
    { cle: "artisan", label: "Artisan", tri: (a, b) => (a.artisan || "~").localeCompare(b.artisan || "~") },
    { cle: "prevision", label: "Date prévisionnelle", tri: (a, b) => comparerDates(a.sav.datePrevisionnelle, b.sav.datePrevisionnelle) },
    { cle: "intervention", label: "Intervention artisan", tri: (a, b) => comparerDates(a.sav.artisan_date_intervention, b.sav.artisan_date_intervention) },
    { cle: "taches", label: "Tâches" },
    { cle: "statut", label: "Statut", tri: (a, b) => a.statut.ordre - b.statut.ordre },
  ];

  const triees = useMemo(() => {
    if (!tri) return enrichies;
    const col = COLONNES.find((c) => c.cle === tri.cle);
    return [...enrichies].sort((a, b) => col.tri(a, b) * tri.sens);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enrichies, tri]);

  const changerTri = (cle) =>
    setTri((t) => (t?.cle === cle ? (t.sens === 1 ? { cle, sens: -1 } : null) : { cle, sens: 1 }));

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
                  <button
                    type="button"
                    onClick={() => changerTri(col.cle)}
                    className="inline-flex items-center gap-1 hover:text-primary"
                  >
                    {col.label}
                    {tri?.cle === col.cle ? (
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
          {triees.map(({ sav, echeance, statut, artisan, coches, total }) => {
            const enRetard = echeance.niveau === "retard";
            return (
              <tr
                key={sav.id}
                onClick={() => onOuvrir(sav)}
                className={cn(
                  "group border-t cursor-pointer",
                  enRetard ? "bg-red-50/60 hover:bg-red-100/60" : "hover:bg-muted/40",
                  sav.archive && "text-muted-foreground"
                )}
              >
                <td
                  className={cn(
                    "sticky left-0 z-10 px-3 py-2 max-w-[220px] border-l-4",
                    enRetard ? "bg-red-50 group-hover:bg-red-100 border-l-red-500" : "bg-background group-hover:bg-muted border-l-transparent"
                  )}
                >
                  <div className="font-medium truncate" title={sav.nomClient}>{sav.nomClient}</div>
                </td>
                <td className="px-3 py-2 whitespace-nowrap">{dateCourte(sav.dateOuverture) || "—"}</td>
                <td className="px-3 py-2 max-w-[200px]">
                  {artisan ? <div className="truncate" title={artisan}>{artisan}</div> : <span className="text-muted-foreground">—</span>}
                </td>
                <td className="px-3 py-2"><CelluleEcheance sav={sav} echeance={echeance} /></td>
                <td className="px-3 py-2 whitespace-nowrap">
                  {sav.artisan_date_intervention ? dateCourte(sav.artisan_date_intervention) : <span className="text-muted-foreground">—</span>}
                </td>
                <td className="px-3 py-2"><Progression coches={coches} total={total} /></td>
                <td className="px-3 py-2">
                  <span className={cn("inline-flex whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium", statut.style)}>
                    {statut.libelle}
                  </span>
                </td>
                <td className="px-3 py-2" onClick={(e) => e.stopPropagation()}>
                  <div className="flex justify-end gap-1">
                    {!sav.archive && (
                      <Button size="icon" variant="ghost" title="Modifier les informations" onClick={() => onModifier(sav)}>
                        <Edit className="h-4 w-4" />
                      </Button>
                    )}
                    {(sav.archive || sav.constructeur_valide) && (
                      <Button size="icon" variant="ghost" title={sav.archive ? "Restaurer" : "Archiver"} onClick={() => onArchiver(sav)}>
                        {sav.archive ? <ArchiveRestore className="h-4 w-4" /> : <Archive className="h-4 w-4" />}
                      </Button>
                    )}
                    <Button size="icon" variant="ghost" title="Supprimer" onClick={() => onSupprimer(sav.id)}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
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
