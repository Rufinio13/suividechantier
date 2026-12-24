// Comptes rendus : affichage des dates et lien avec les notes d'actions des commentaires.
import { format, parseISO } from 'date-fns';
import { fr } from 'date-fns/locale';

export const formatDateCR = (d) => { try { return format(parseISO(d), 'dd/MM/yyyy', { locale: fr }); } catch { return '-'; } };

/** Lien vers les notes d'actions (colonne commentaires_chantier.compte_rendu_id). */
export const lienCompteRendu = (cr) => ({
  champ: 'compte_rendu_id',
  id: cr.id,
  chantierId: cr.chantier_id,
  titre: `Actions compte rendu du ${formatDateCR(cr.date)}`,
});
