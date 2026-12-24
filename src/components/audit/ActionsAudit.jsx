// Actions d'un audit. Elles sont enregistrées comme des notes des commentaires du chantier
// (commentaires_chantier, audit_id = l'audit) : une note « Chantier » (catégorie journal)
// et/ou une note « BE » (catégorie bureau_etudes), créées à la première action.
// Cocher une action dans les commentaires la coche ici aussi, et inversement.
import React from 'react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { useToast } from '@/components/ui/use-toast';
import { ListTodo, HardHat, Ruler } from 'lucide-react';
import { useCommentaires, nouvelId } from '@/context/CommentairesContext.jsx';
import { parseTaches } from '@/components/taches/TachesInline.jsx';
import { TableauPointsBE } from '@/components/taches/PointsBE.jsx';
import { formatDateAudit } from '@/components/audit/auditUtils';

export const DESTINATIONS_ACTION = [
  { value: 'journal', label: 'Chantier', icon: HardHat },
  { value: 'bureau_etudes', label: 'BE', icon: Ruler },
];

export const titreNoteActions = (audit) => `Actions audit du ${formatDateAudit(audit.date_audit)}`;

const categorieDe = (c) => c.categorie || 'journal';

/**
 * Lien entre un document (audit, compte rendu…) et ses notes d'actions dans les commentaires.
 * { champ: colonne de commentaires_chantier, id, chantierId, titre: titre des notes créées }
 */
export const lienAudit = (audit) => ({ champ: 'audit_id', id: audit.id, chantierId: audit.chantier_id, titre: titreNoteActions(audit) });

/** Notes des commentaires qui portent les actions d'un document, et fonctions pour les modifier. */
export function useActionsLiees(lien) {
  const { commentaires, addCommentaire, modifierLignes } = useCommentaires();
  const notesAudit = commentaires.filter((c) => c[lien.champ] === lien.id);
  const noteDe = (categorie) => notesAudit.find((c) => categorieDe(c) === categorie) || null;
  const lignesDe = (categorie) => { const n = noteDe(categorie); return n ? parseTaches(n.texte) : []; };

  const ajouterAction = async (point, categorie = 'journal') => {
    const ligne = { id: nouvelId(), checked: false, importance: 'normale', ...point };
    const note = noteDe(categorie);
    if (note) return modifierLignes(note.id, (l) => [...l, ligne]);
    return addCommentaire(lien.chantierId, lien.titre, JSON.stringify([ligne]), categorie, { [lien.champ]: lien.id });
  };

  const modifier = (categorie) => async (transformer) => {
    const note = noteDe(categorie);
    return note ? modifierLignes(note.id, transformer) : null;
  };

  const toutes = DESTINATIONS_ACTION.flatMap((d) => lignesDe(d.value));
  return {
    notes: notesAudit,
    noteDe,
    lignesDe,
    toutes,
    nbTotal: toutes.length,
    nbFaites: toutes.filter((l) => l.checked).length,
    ajouterAction,
    modifier,
  };
}

export const useActionsAudit = (audit) => useActionsLiees(lienAudit(audit));

/**
 * Tableaux d'actions d'un audit, un par destination (Chantier, BE).
 * - ajoutPossible : affiche la saisie d'une nouvelle action (dans l'audit)
 * - masquerVides : n'affiche que les destinations qui ont des actions (liste sous les audits)
 */
export function TableauxActions({ lien, ajoutPossible = true, masquerVides = false }) {
  const { toast } = useToast();
  const { auteur } = useCommentaires();
  const { lignesDe, ajouterAction, modifier } = useActionsLiees(lien);

  const erreur = (message, error) => {
    console.error(message, error);
    toast({ title: 'Erreur', description: message, variant: 'destructive' });
  };

  const ajouter = (categorie) => async (point) => {
    try {
      await ajouterAction(point, categorie);
      return true;
    } catch (e) {
      erreur("Impossible d'ajouter l'action.", e);
      return false;
    }
  };

  const destinations = DESTINATIONS_ACTION.filter((d) => !masquerVides || lignesDe(d.value).length > 0);

  return (
    <div className="space-y-4">
      {destinations.map(({ value, label, icon: Icon }) => {
        const lignes = lignesDe(value);
        const faites = lignes.filter((l) => l.checked).length;
        return (
          <div key={value}>
            <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-700 mb-1">
              <Icon className="h-4 w-4 text-slate-500" />{label}
              {lignes.length > 0 && <span className="font-normal text-xs text-slate-500">· {faites} / {lignes.length} faite(s)</span>}
            </p>
            <TableauPointsBE
              lignes={lignes}
              auteur={auteur}
              onModifier={modifier(value)}
              onErreur={erreur}
              onAjouter={ajoutPossible ? ajouter(value) : undefined}
            />
          </div>
        );
      })}
    </div>
  );
}

export const TableauxActionsAudit = ({ audit, ...props }) => <TableauxActions lien={lienAudit(audit)} {...props} />;

/** Carte « Actions d'amélioration » affichée dans un audit. */
export function ActionsAudit({ audit }) {
  const { nbTotal, nbFaites } = useActionsAudit(audit);
  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-lg font-semibold flex items-center gap-2"><ListTodo className="h-5 w-5 text-primary" />Actions d’amélioration</h3>
          {nbTotal > 0 && <span className="text-sm text-slate-600">{nbFaites} / {nbTotal} faite(s)</span>}
        </div>
        <p className="text-xs text-slate-500">
          Les actions arrivent dans les commentaires du chantier, rubrique « Chantier » ou « BE ».
          On peut les cocher ici ou dans les commentaires.
        </p>
      </CardHeader>
      <CardContent>
        <TableauxActionsAudit audit={audit} />
      </CardContent>
    </Card>
  );
}
