import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Edit, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';
import { format, parseISO } from 'date-fns';
import { fr } from 'date-fns/locale';

const STYLES_STATUT = {
  commandee: 'bg-green-100 text-green-800 border-green-200',
  retard: 'bg-red-100 text-red-800 border-red-200',
  attente: 'bg-slate-100 text-slate-600 border-slate-200',
};
const PASTILLE_STATUT = { commandee: 'bg-green-500', retard: 'bg-red-500', attente: 'bg-slate-400' };
const LIBELLE_STATUT = { commandee: 'Commandée', retard: 'En retard', attente: 'Non commandée' };
// Tri des statuts : les retards d'abord
const ORDRE_STATUT = { retard: 0, attente: 1, commandee: 2 };

export const statutCommande = (commande, isEnRetard) =>
  commande.date_commande_reelle ? 'commandee' : isEnRetard ? 'retard' : 'attente';

function BadgeStatut({ statut }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium',
        STYLES_STATUT[statut]
      )}
    >
      <span className={cn('h-2 w-2 rounded-full', PASTILLE_STATUT[statut])} />
      {LIBELLE_STATUT[statut]}
    </span>
  );
}

const formatDate = (d) => {
  if (!d) return '—';
  try {
    return format(parseISO(d), 'dd/MM/yyyy', { locale: fr });
  } catch {
    return '—';
  }
};

const comparerDates = (a, b) => {
  if (!a && !b) return 0;
  if (!a) return 1;
  if (!b) return -1;
  return a.localeCompare(b);
};

const fournisseurDe = (c) => c.fournisseurs?.nomsocieteF || '';

const COLONNES = [
  { cle: 'nom', label: 'Commande', tri: (a, b) => (a.nom_commande || '').localeCompare(b.nom_commande || '') },
  { cle: 'fournisseur', label: 'Fournisseur', tri: (a, b) => (fournisseurDe(a) || '~').localeCompare(fournisseurDe(b) || '~') },
  { cle: 'statut', label: 'Statut', tri: (a, b) => ORDRE_STATUT[a._statut] - ORDRE_STATUT[b._statut] },
  { cle: 'prev', label: 'Cde prévue', tri: (a, b) => comparerDates(a.date_commande_previsionnelle, b.date_commande_previsionnelle) },
  { cle: 'reelle', label: 'Cde réelle', tri: (a, b) => comparerDates(a.date_commande_reelle, b.date_commande_reelle) },
  { cle: 'livraison', label: 'Livraison souhaitée', tri: (a, b) => comparerDates(a.date_livraison_souhaitee, b.date_livraison_souhaitee) },
  { cle: 'delai', label: 'Délai', tri: (a, b) => (a.delai_commande_semaines || 0) - (b.delai_commande_semaines || 0) },
  { cle: 'livree', label: 'Livrée' },
];

/**
 * Vue tableau des commandes d'un chantier (même style que le tableau des artisans).
 * Sans tri choisi, l'ordre reçu est conservé (retards d'abord, puis date prévue).
 */
export function CommandesTable({ commandes, isCommandeEnRetard, onEdit, onDelete, onToggleLivraison }) {
  const [tri, setTri] = useState(null);

  const lignes = useMemo(() => {
    const enrichies = commandes.map((c) => ({ ...c, _statut: statutCommande(c, isCommandeEnRetard(c)) }));
    const col = tri && COLONNES.find((c) => c.cle === tri.cle);
    if (!col?.tri) return enrichies;
    return [...enrichies].sort((a, b) => col.tri(a, b) * tri.sens);
  }, [commandes, isCommandeEnRetard, tri]);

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
                className={cn('px-3 py-2.5 font-semibold whitespace-nowrap', i === 0 && 'sticky left-0 z-10 bg-muted')}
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
          {lignes.map((c) => {
            const livree = !!c.livraison_realisee;
            return (
              <tr
                key={c.id}
                onClick={() => onEdit(c)}
                className={cn('group border-t cursor-pointer hover:bg-muted/40', livree && 'text-muted-foreground')}
              >
                <td className="sticky left-0 z-10 bg-background group-hover:bg-muted px-3 py-2 max-w-[220px]">
                  <div className="font-medium truncate" title={c.nom_commande}>{c.nom_commande}</div>
                  {c.notes && <div className="text-xs text-muted-foreground truncate" title={c.notes}>{c.notes}</div>}
                </td>
                <td className="px-3 py-2 max-w-[180px] truncate" title={fournisseurDe(c)}>{fournisseurDe(c) || '—'}</td>
                <td className="px-3 py-2"><BadgeStatut statut={c._statut} /></td>
                <td className={cn('px-3 py-2 whitespace-nowrap', c._statut === 'retard' && 'text-red-600 font-semibold')}>
                  {formatDate(c.date_commande_previsionnelle)}
                </td>
                <td className="px-3 py-2 whitespace-nowrap">{formatDate(c.date_commande_reelle)}</td>
                <td className="px-3 py-2 whitespace-nowrap">{formatDate(c.date_livraison_souhaitee)}</td>
                <td className="px-3 py-2 whitespace-nowrap">{c.delai_commande_semaines ?? '—'} sem.</td>
                <td className="px-3 py-2" onClick={(e) => e.stopPropagation()}>
                  <Checkbox
                    checked={livree}
                    onCheckedChange={() => onToggleLivraison(c.id, !livree)}
                    aria-label="Livraison réalisée"
                  />
                </td>
                <td className="px-3 py-2" onClick={(e) => e.stopPropagation()}>
                  <div className="flex justify-end gap-1">
                    <Button size="icon" variant="ghost" title="Modifier" onClick={() => onEdit(c)}>
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button size="icon" variant="ghost" title="Supprimer" onClick={() => onDelete(c.id)}>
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
