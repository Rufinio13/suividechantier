// Grille d'audit de chantier
// Le référentiel de chaque société est enregistré dans la table referentiel_audit
// (page « Référentiel » > onglet « Audit »). GRILLE_AUDIT_DEFAUT (EVAbois 004C)
// sert de point de départ tant que la société n'a pas enregistré le sien.
// Chaque audit garde une copie de la grille utilisée (audits_chantier.grille) :
// modifier le référentiel ne change pas les audits déjà faits.
// Notation : Bon = 3, Moyen = 1, Mauvais = 0. Un point S.O. est retiré du maximum.
// Les résultats sont toujours recalculés à partir des réponses de l'audit : changer le barème
// ici met à jour tous les audits, y compris ceux déjà faits.

export const NOTES_AUDIT = [
  { value: 'bon', label: 'Bon', points: 3 },
  { value: 'moyen', label: 'Moyen', points: 1 },
  { value: 'mauvais', label: 'Mauvais', points: 0 },
  { value: 'so', label: 'S.O.', points: null },
];

export const POINTS_MAX_PAR_POINT = 3;

export const GRILLE_AUDIT_DEFAUT = [
  {
    id: 'A',
    titre: 'Avant la visite',
    contexte: 'Au bureau, dans l’application',
    duree: '5 min',
    points: [
      { id: 'a_avancement_maj', theme: 'Avancement', libelle: 'Mis à jour dans l’application depuis moins de 7 jours' },
      { id: 'a_photos', theme: 'Photos', libelle: 'Une par point contrôlé, avant que le lot suivant recouvre' },
      { id: 'a_autocontrole', theme: 'Auto-contrôle', libelle: 'Grille qualité remplie pour le dernier lot terminé' },
      { id: 'a_points_surveiller', theme: 'Points à surveiller', libelle: 'Date et responsable renseignés dans l’application' },
    ],
  },
  {
    id: 'B',
    titre: 'Avec le conducteur',
    contexte: 'Sur chantier',
    duree: '4 min',
    points: [
      { id: 'b_preparation', theme: 'Préparation', libelle: 'Vérification des points à surveiller en amont' },
      { id: 'b_etat_avancement', theme: 'État d’avancement', libelle: 'Connaissance de l’état d’avancement' },
      { id: 'b_planning', theme: 'Maîtrise du planning', libelle: 'Retard, cause et rattrapage connus' },
      { id: 'b_logistique', theme: 'Logistique', libelle: 'Matériel disponible pour les artisans' },
      { id: 'b_point_artisans', theme: 'Point avec les artisans', libelle: 'Point sur les prestations et engagements notés' },
      { id: 'b_autocontrole_appli', theme: 'Autocontrôle', libelle: 'Utilisation de l’application et prise des photos' },
      { id: 'b_reactivite', theme: 'Réactivité', libelle: 'Gestion d’un problème inattendu' },
      { id: 'b_travaux_en_plus', theme: 'Travaux en plus', libelle: 'Indication au BE dans l’application' },
      { id: 'b_etat_chantier', theme: 'Vérification état chantier', libelle: 'Tour du chantier et nettoyage' },
      { id: 'b_points_vus', theme: 'Points à surveiller', libelle: 'Vérification des points vus en amont' },
    ],
  },
  {
    id: 'C',
    titre: 'Tour du chantier',
    contexte: 'Sur chantier',
    duree: '6 min',
    points: [
      { id: 'c_avancement_reel', theme: 'Avancement réel', libelle: 'Identique à celui de l’application' },
      { id: 'c_plans', theme: 'Plans', libelle: 'Dernière version sur place, avec les notations utiles' },
      { id: 'c_controle_hasard', theme: 'Contrôle au hasard', libelle: 'Une cote ou un aplomb conforme au plan' },
      { id: 'c_materiel_stocke', theme: 'Matériel sur place', libelle: 'Stocké hors sol et protégé de la pluie' },
      { id: 'c_chutes_hauteur', theme: 'Chutes de hauteur', libelle: 'Garde-corps en place, trémies fermées' },
      { id: 'c_epi', theme: 'Protections individuelles', libelle: 'Portées par tous' },
      { id: 'c_acces', theme: 'Accès', libelle: 'Chantier fermé, panneau visible, voisinage respecté' },
      { id: 'c_materiel_enleve', theme: 'Matériel enlevé', libelle: 'Rien d’inutile ne reste sur place' },
      { id: 'c_etat_general', theme: 'État général', libelle: 'Sols propres, passages dégagés' },
      { id: 'c_dechets', theme: 'Déchets', libelle: 'Triés, benne non débordante' },
    ],
  },
];

const pointsParNote = Object.fromEntries(NOTES_AUDIT.map((n) => [n.value, n.points]));

/** Identifiant pour une nouvelle section ou un nouveau point du référentiel. */
export function nouvelIdAudit(prefixe = 'pt') {
  const alea = globalThis.crypto?.randomUUID?.() || `${Date.now()}_${Math.random().toString(36).slice(2)}`;
  return `${prefixe}_${alea}`;
}

/** Nombre de points d'une grille. */
export const nbPointsGrille = (grille = []) => grille.reduce((n, s) => n + (s.points || []).length, 0);

/**
 * Calcule les scores d'un audit.
 * Un point non renseigné compte dans le maximum (comme un « Mauvais ») :
 * on ne peut pas améliorer sa note en laissant des points vides.
 * @param {Array} grille sections et points (copie enregistrée dans l'audit)
 * @param {Object} resultats { [idPoint]: { note, observation } }
 * @returns {{ sections: Object, score: number, scoreMax: number, pourcentage: number|null, noteSur20: number|null, nbNonRenseignes: number }}
 */
export function calculerScoreAudit(grille = [], resultats = {}) {
  const sections = {};
  let score = 0;
  let scoreMax = 0;
  let nbNonRenseignes = 0;

  grille.forEach((section) => {
    let pts = 0;
    let max = 0;
    (section.points || []).forEach((point) => {
      const note = resultats[point.id]?.note;
      if (note === 'so') return;
      max += POINTS_MAX_PAR_POINT;
      if (note && pointsParNote[note] != null) pts += pointsParNote[note];
      else nbNonRenseignes += 1;
    });
    sections[section.id] = { points: pts, max };
    score += pts;
    scoreMax += max;
  });

  const pourcentage = scoreMax > 0 ? (score / scoreMax) * 100 : null;
  // note_sur_20 reste enregistrée en base pour compatibilité ; l'affichage se fait en pourcentage
  const noteSur20 = scoreMax > 0 ? Math.round((score / scoreMax) * 20 * 100) / 100 : null;
  return { sections, score, scoreMax, pourcentage, noteSur20, nbNonRenseignes };
}

/** Scores d'un audit enregistré, recalculés avec le barème actuel à partir de sa grille et de ses réponses. */
export const scoreAudit = (audit) => calculerScoreAudit(audit?.grille || [], audit?.resultats || {});

/** Pourcentage d'un audit enregistré (points obtenus / points possibles), null si rien à noter. */
export const pourcentageAudit = (audit) => scoreAudit(audit).pourcentage;

/** Moyenne des pourcentages d'une liste d'audits (ceux sans note sont ignorés). */
export function moyenneAudits(audits = []) {
  const notes = audits.map(pourcentageAudit).filter((n) => n != null);
  if (notes.length === 0) return null;
  return Math.round((notes.reduce((s, n) => s + n, 0) / notes.length) * 100) / 100;
}
