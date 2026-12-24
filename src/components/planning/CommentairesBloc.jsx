import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { useToast } from '@/components/ui/use-toast';
import { useCommentaires, nouvelId } from '@/context/CommentairesContext.jsx';
import { Plus, Edit2, Trash2, MessageSquare, Ruler, Check, CalendarDays, CheckCircle2, ClipboardCheck, FileText } from 'lucide-react';
import { SaisieRapide, parseTaches, formatDateHeure } from '@/components/taches/TachesInline.jsx';
import { TableauPointsBE } from '@/components/taches/PointsBE.jsx';
import { estPourAujourdhui } from '@/lib/bureauEtudes';

// Couleurs communes : bleu clair en cours, vert clair quand tout est coché
const COULEURS = {
  enCours: {
    carte: 'bg-gradient-to-r from-blue-50 to-blue-100 border-blue-300',
    titre: 'text-blue-900',
    texte: 'text-blue-800',
  },
  termine: {
    carte: 'bg-gradient-to-r from-green-50 to-green-100 border-green-300',
    titre: 'text-green-900',
    texte: 'text-green-800',
  },
};

// Libellés par catégorie de commentaire
export const CATEGORIES_COMMENTAIRE = {
  journal: {
    titre: 'Chantier',
    description: 'Suivez les discussions et notes importantes relatives à ce chantier.',
    placeholder: 'Nouveau commentaire : titre…',
    vide: 'Aucun commentaire pour ce chantier pour le moment.',
    icon: MessageSquare,
  },
  bureau_etudes: {
    titre: "Bureau d'Études",
    description: "Notes et échanges avec le bureau d'études pour ce chantier.",
    placeholder: 'Nouvelle note BE : titre…',
    vide: "Aucune note du bureau d'études pour ce chantier pour le moment.",
    icon: Ruler,
  },
};

export const parseLignes = (commentaire) => parseTaches(commentaire.texte);

// Filtre « Aujourd'hui » : la note a au moins une tâche prévue aujourd'hui, en retard ou sans date
export const noteAPourAujourdhui = (commentaire) => parseLignes(commentaire).some(estPourAujourdhui);

// Note terminée : elle a des tâches et elles sont toutes cochées.
// Les anciennes notes archivées sont rangées avec les terminées.
export const toutCoche = (commentaire) => {
  const lignes = parseLignes(commentaire);
  return lignes.length > 0 && lignes.every(l => l.checked);
};
export const noteTerminee = (commentaire) => !!commentaire.archive || toutCoche(commentaire);

// Bouton bascule d'un filtre (vert quand actif)
export function BoutonFiltre({ actif, onClick, icon: Icon, children, title }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={actif} title={title}
      className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-sm font-medium transition ${actif
        ? 'border-[#9FC760] bg-[#9FC760] text-white'
        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'}`}>
      {Icon && <Icon size={15} />} {children}
    </button>
  );
}

export function BoutonAujourdhui({ actif, onClick }) {
  return (
    <BoutonFiltre actif={actif} onClick={onClick} icon={CalendarDays} title="Tâches prévues aujourd'hui, en retard et sans date">
      Aujourd'hui
    </BoutonFiltre>
  );
}

// Filtres communs : Aujourd'hui · Notes terminées
export function FiltresNotes({ filtres, setFiltres, nbTerminees }) {
  const basculer = (cle) => () => setFiltres(f => ({ ...f, [cle]: !f[cle] }));
  return (
    <div className="flex flex-wrap items-center gap-2">
      <BoutonAujourdhui actif={filtres.jour} onClick={basculer('jour')} />
      <BoutonFiltre actif={filtres.terminees} onClick={basculer('terminees')} icon={CheckCircle2}
        title="Afficher les notes terminées et les tâches cochées">
        Notes terminées ({nbTerminees})
      </BoutonFiltre>
    </div>
  );
}

export const FILTRES_PAR_DEFAUT = { jour: false, terminees: false };

// Notes à afficher selon les filtres : les notes terminées sont masquées sauf filtre « Notes terminées »
export const filtrerNotes = (notes, filtres) => notes
  .filter(n => filtres.terminees || !noteTerminee(n))
  .filter(n => !filtres.jour || noteAPourAujourdhui(n));

// Une note (journal ou BE) : titre + tâches. Utilisée par le Planning et l'onglet BE.
// - masquerCoches : les tâches cochées sont masquées (filtre « Notes terminées » inactif)
export function CommentaireCarte({ commentaire, filtreJour = false, masquerCoches = false }) {
  const { toast } = useToast();
  const {
    updateCommentaire, deleteCommentaire, modifierLignes, setArchive, auteur,
  } = useCommentaires();

  const [titreEdite, setTitreEdite] = useState(null);

  const lignes = parseLignes(commentaire);
  const nbCoches = lignes.filter(l => l.checked).length;
  const nbTotal = lignes.length;
  const s = noteTerminee(commentaire) ? COULEURS.termine : COULEURS.enCours;

  const erreur = (message, error) => {
    console.error(message, error);
    toast({ title: 'Erreur', description: message, variant: 'destructive' });
  };

  // Ancienne note archivée : toute modification la sort de l'archive (elle redevient une note normale)
  const modifier = async (transformer) => {
    const res = await modifierLignes(commentaire.id, transformer);
    if (commentaire.archive) await setArchive(commentaire.id, false).catch(e => console.error(e));
    return res;
  };

  // Point complet { texte, importance, date_prevue, commentaire, qui } saisi dans le tableau
  const ajouterLigne = async (point) => {
    try {
      await modifier((l) => [...l, {
        id: nouvelId(), checked: false, importance: 'normale', ...point,
      }]);
      return true;
    } catch (error) {
      erreur("Impossible d'ajouter la tâche.", error);
      return false;
    }
  };

  const validerTitre = async () => {
    const titre = (titreEdite ?? '').trim();
    setTitreEdite(null);
    if (!titre || titre === commentaire.titre) return;
    try {
      await updateCommentaire(commentaire.id, { titre });
    } catch (error) {
      erreur("Impossible d'enregistrer le titre.", error);
    }
  };

  const supprimer = async () => {
    if (!window.confirm('Êtes-vous sûr de vouloir supprimer ce commentaire ?')) return;
    try {
      await deleteCommentaire(commentaire.id);
    } catch (error) {
      erreur('Impossible de supprimer le commentaire.', error);
    }
  };

  return (
    <li className={`p-4 border-2 rounded-lg shadow-sm ${s.carte}`}>
      {/* En-tête : titre + compteur + actions */}
      <div className="flex items-start justify-between gap-2 mb-3">
        <div className="flex-1 min-w-0">
          {titreEdite !== null ? (
            <div className="flex items-center gap-1">
              <SaisieRapide value={titreEdite} onChange={setTitreEdite} onSubmit={validerTitre}
                onCancel={() => setTitreEdite(null)} autoFocus className="flex-1" />
              <Button size="icon" className="h-8 w-8 shrink-0" onClick={validerTitre} title="Valider">
                <Check size={16} />
              </Button>
            </div>
          ) : (
            <h4
              className={`font-semibold text-base cursor-text ${s.titre}`}
              onDoubleClick={() => setTitreEdite(commentaire.titre || '')}
              title="Double-clic pour modifier le titre"
            >
              {commentaire.compte_rendu_id && (
                <span className="inline-flex items-center gap-1 mr-2 align-middle text-[11px] font-medium px-1.5 py-0.5 rounded bg-white/70 text-slate-600 border" title="Actions issues d'un compte rendu (onglet Compte rendu)">
                  <FileText size={12} />Compte rendu
                </span>
              )}
              {commentaire.audit_id && (
                <span className="inline-flex items-center gap-1 mr-2 align-middle text-[11px] font-medium px-1.5 py-0.5 rounded bg-white/70 text-slate-600 border" title="Actions issues d'un audit de chantier (onglet Audit)">
                  <ClipboardCheck size={12} />Audit
                </span>
              )}
              {commentaire.titre}
            </h4>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {nbTotal > 0 && (
            <span className="text-xs px-2 py-1 rounded text-slate-600 bg-white/50">
              {nbCoches}/{nbTotal} cochés
            </span>
          )}
          <Button variant="ghost" size="icon" title="Modifier le titre"
            onClick={() => setTitreEdite(commentaire.titre || '')}
            className="h-8 w-8 text-slate-600 hover:text-slate-800 hover:bg-white/50">
            <Edit2 size={15} />
          </Button>
          <Button variant="ghost" size="icon" title="Supprimer" onClick={supprimer}
            className="h-8 w-8 text-red-600 hover:text-red-700 hover:bg-red-100">
            <Trash2 size={15} />
          </Button>
        </div>
      </div>

      {/* Tableau priorité / désignation / date / commentaire / qui / terminé (journal et BE) */}
      <TableauPointsBE
        lignes={lignes}
        auteur={auteur}
        onModifier={modifier}
        onErreur={erreur}
        onAjouter={(point) => ajouterLigne(point)}
        filtreJour={filtreJour}
        masquerCoches={masquerCoches}
      />

      <p className="text-xs mt-3 italic text-slate-600">
        Par {commentaire.auteur} - {formatDateHeure(commentaire.date)}
      </p>
    </li>
  );
}

// Bloc de notes (journal, bureau d'études) d'un chantier, avec ses filtres.
// `commentaires` : toutes les notes de la catégorie.
export function CommentairesBloc({ categorie, chantierId, commentaires, className = '' }) {
  const theme = CATEGORIES_COMMENTAIRE[categorie];
  const Icon = theme.icon;
  const { toast } = useToast();
  const { addCommentaire } = useCommentaires();

  const [titre, setTitre] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [filtres, setFiltres] = useState(FILTRES_PAR_DEFAUT);

  const notesAffichees = filtrerNotes(commentaires, filtres);
  const nbTerminees = commentaires.filter(noteTerminee).length;

  // Les tâches s'ajoutent ensuite dans le tableau de la note
  const creer = async () => {
    const t = titre.trim();
    if (!t || envoi) return;
    setEnvoi(true);
    try {
      await addCommentaire(chantierId, t, JSON.stringify([]), categorie);
      setTitre('');
    } catch (error) {
      console.error('Erreur création commentaire:', error);
      toast({ title: 'Erreur', description: "Impossible d'ajouter le commentaire.", variant: 'destructive' });
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="text-xl flex items-center">
          <Icon className="mr-2 h-5 w-5 text-primary" />
          {theme.titre}
        </CardTitle>
        <CardDescription>{theme.description}</CardDescription>

        {commentaires.length > 0 && (
          <div className="pt-2">
            <FiltresNotes filtres={filtres} setFiltres={setFiltres} nbTerminees={nbTerminees} />
          </div>
        )}

        {/* Création directe d'une note */}
        <div className="flex flex-col sm:flex-row gap-2 pt-3">
          <SaisieRapide value={titre} onChange={setTitre} onSubmit={creer}
            placeholder={theme.placeholder} className="h-9 sm:flex-1" />
          <Button onClick={creer} disabled={!titre.trim() || envoi} className="h-9">
            <Plus className="mr-1 h-4 w-4" /> Ajouter
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {notesAffichees.length > 0 ? (
          <ul className="space-y-3">
            {notesAffichees.map(commentaire => (
              <CommentaireCarte key={commentaire.id} commentaire={commentaire}
                filtreJour={filtres.jour} masquerCoches={!filtres.terminees} />
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground text-center py-4">
            {commentaires.length === 0
              ? theme.vide
              : filtres.jour
                ? "Aucune tâche pour aujourd'hui, en retard ou sans date."
                : 'Aucune note en cours. Activez « Notes terminées » pour voir les autres.'}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
