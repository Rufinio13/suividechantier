import { addMonths, format, parseISO, subMonths } from 'date-fns';

// Durée de validité d'une attestation URSSAF (attestation de vigilance)
export const URSSAF_VALIDITE_MOIS = 6;

const toIso = (date) => format(date, 'yyyy-MM-dd');

/** Décennale couvrant la date donnée (dates au format 'yyyy-MM-dd'). */
export function isDecennaleValide(attestation, date = new Date()) {
  const jour = toIso(date);
  return !!attestation?.date_debut && !!attestation?.date_fin
    && attestation.date_debut <= jour && jour <= attestation.date_fin;
}

/** Attestation URSSAF de moins de 6 mois à la date donnée. */
export function isUrssafValide(attestation, date = new Date()) {
  return !!attestation?.date_attestation
    && attestation.date_attestation >= toIso(subMonths(date, URSSAF_VALIDITE_MOIS))
    && attestation.date_attestation <= toIso(date);
}

/** Décennale valide à la date donnée (la plus récente si plusieurs), sinon null. */
export function getDecennaleValide(attestations = [], date = new Date()) {
  return attestations
    .filter((a) => a.type === 'decennale' && isDecennaleValide(a, date))
    .sort((a, b) => b.date_debut.localeCompare(a.date_debut))[0] || null;
}

/** Date (yyyy-MM-dd) de la plus récente attestation URSSAF enregistrée, sinon null. */
export function getDerniereUrssafDate(attestations = []) {
  return attestations
    .filter((a) => a.type === 'urssaf' && a.date_attestation)
    .map((a) => a.date_attestation)
    .sort()
    .pop() || null;
}

const formatFr = (iso) => (iso ? format(parseISO(iso), 'dd/MM/yyyy') : '');

/**
 * État de conformité d'un artisan à partir de ses attestations.
 * decennaleRequise / urssafRequise = false : artisan non soumis à ce contrôle.
 * dateDernierChantier (yyyy-MM-dd) : artisan qui ne travaille plus avec la société ;
 *   seule compte alors la décennale couvrant cette date (l'URSSAF n'est plus demandée).
 * inactif sans date : la décennale ne peut pas être vérifiée → non conforme.
 */
export function getConformiteArtisan(
  attestations = [],
  date = new Date(),
  { decennaleRequise = true, urssafRequise = true, inactif = false, dateDernierChantier = null } = {}
) {
  const dateDecennale = inactif && dateDernierChantier ? parseISO(dateDernierChantier) : date;
  const decennaleOk = !decennaleRequise ||
    (!(inactif && !dateDernierChantier) && !!getDecennaleValide(attestations, dateDecennale));
  const urssafOk = inactif || !urssafRequise ||
    attestations.some((a) => a.type === 'urssaf' && isUrssafValide(a, date));

  const motifs = [];
  if (!decennaleOk) {
    if (inactif && !dateDernierChantier) motifs.push('Date du dernier chantier à renseigner');
    else if (inactif) motifs.push(`Aucune décennale couvrant le dernier chantier (${formatFr(dateDernierChantier)})`);
    else motifs.push('Décennale absente ou expirée');
  }
  if (!urssafOk) motifs.push(`URSSAF absente ou de plus de ${URSSAF_VALIDITE_MOIS} mois`);

  return {
    decennaleOk,
    urssafOk,
    ok: decennaleOk && urssafOk,
    motifs,
    inactif,
    dateDernierChantier,
    derniereUrssafDate: getDerniereUrssafDate(attestations),
  };
}

// Seuil "expire bientôt" (badge orange) en jours
export const SEUIL_EXPIRATION_JOURS = 30;

const ajouterJours = (iso, n) => {
  const d = parseISO(iso);
  d.setDate(d.getDate() + n);
  return toIso(d);
};

/**
 * Fin de couverture décennale à partir d'une décennale valide, en enchaînant
 * les renouvellements déjà enregistrés (sans trou de couverture).
 */
function finCouvertureDecennale(decennales, depart) {
  let fin = depart.date_fin;
  let prolonge = true;
  while (prolonge) {
    prolonge = false;
    for (const a of decennales) {
      if (a.date_debut && a.date_fin && a.date_debut <= ajouterJours(fin, 1) && a.date_fin > fin) {
        fin = a.date_fin;
        prolonge = true;
      }
    }
  }
  return fin;
}

/**
 * État détaillé décennale / URSSAF d'un artisan, pour affichage.
 * statut : 'ok' | 'bientot' | 'ko' | 'na' (non requise)
 * dateFin (yyyy-MM-dd) : fin de validité (ou date d'expiration si 'ko')
 * libelle : texte court ; motif : texte détaillé (infobulle)
 */
export function getEtatAttestations(attestations = [], st = {}, date = new Date()) {
  const { decennaleRequise, urssafRequise, inactif, dateDernierChantier } = optionsConformite(st);
  const jour = toIso(date);
  const seuil = ajouterJours(jour, SEUIL_EXPIRATION_JOURS);

  // ── Décennale
  let decennale;
  const decennales = attestations.filter((a) => a.type === 'decennale' && a.date_debut && a.date_fin);
  if (!decennaleRequise) {
    decennale = { statut: 'na', dateFin: null, libelle: 'Non requise', motif: 'Décennale non requise pour cet artisan' };
  } else if (inactif) {
    if (!dateDernierChantier) {
      decennale = { statut: 'ko', dateFin: null, libelle: 'À vérifier', motif: 'Date du dernier chantier à renseigner' };
    } else if (getDecennaleValide(decennales, parseISO(dateDernierChantier))) {
      decennale = { statut: 'ok', dateFin: null, libelle: 'Couvre dernier chantier', motif: `Décennale couvrant le dernier chantier (${formatFr(dateDernierChantier)})` };
    } else {
      decennale = { statut: 'ko', dateFin: null, libelle: 'Non couvert', motif: `Aucune décennale couvrant le dernier chantier (${formatFr(dateDernierChantier)})` };
    }
  } else {
    const valide = getDecennaleValide(decennales, date);
    if (valide) {
      const dateFin = finCouvertureDecennale(decennales, valide);
      const bientot = dateFin <= seuil;
      decennale = {
        statut: bientot ? 'bientot' : 'ok',
        dateFin,
        libelle: bientot ? `Expire le ${formatFr(dateFin)}` : `Valide → ${formatFr(dateFin)}`,
        motif: bientot ? `Décennale expire le ${formatFr(dateFin)} : à renouveler` : `Décennale valide jusqu'au ${formatFr(dateFin)}`,
      };
    } else {
      const derniereFin = decennales.map((a) => a.date_fin).filter((f) => f < jour).sort().pop() || null;
      decennale = derniereFin
        ? { statut: 'ko', dateFin: derniereFin, libelle: `Expirée le ${formatFr(derniereFin)}`, motif: `Décennale expirée le ${formatFr(derniereFin)}` }
        : { statut: 'ko', dateFin: null, libelle: 'Absente', motif: 'Aucune décennale en cours enregistrée' };
    }
  }

  // ── URSSAF (valable 6 mois à compter de la date de l'attestation)
  let urssaf;
  if (!urssafRequise) {
    urssaf = { statut: 'na', dateFin: null, libelle: 'Non requise', motif: 'URSSAF non requise pour cet artisan' };
  } else if (inactif) {
    urssaf = { statut: 'na', dateFin: null, libelle: 'Non requise', motif: 'URSSAF non demandée : ne travaille plus avec nous' };
  } else {
    const derniere = attestations
      .filter((a) => a.type === 'urssaf' && a.date_attestation && a.date_attestation <= jour)
      .map((a) => a.date_attestation)
      .sort()
      .pop() || null;
    if (!derniere) {
      urssaf = { statut: 'ko', dateFin: null, libelle: 'Absente', motif: 'Aucune attestation URSSAF enregistrée' };
    } else {
      const dateFin = toIso(addMonths(parseISO(derniere), URSSAF_VALIDITE_MOIS));
      if (dateFin < jour) {
        urssaf = { statut: 'ko', dateFin, libelle: `Expirée le ${formatFr(dateFin)}`, motif: `Attestation du ${formatFr(derniere)}, expirée le ${formatFr(dateFin)}` };
      } else {
        const bientot = dateFin <= seuil;
        urssaf = {
          statut: bientot ? 'bientot' : 'ok',
          dateFin,
          libelle: bientot ? `Expire le ${formatFr(dateFin)}` : `Valide → ${formatFr(dateFin)}`,
          motif: `Attestation du ${formatFr(derniere)}, valide jusqu'au ${formatFr(dateFin)}`,
        };
      }
    }
  }

  return { decennale, urssaf };
}

/** Options de conformité à partir de la fiche artisan (table soustraitants). */
export function optionsConformite(st) {
  return {
    decennaleRequise: !st?.decennale_non_requise,
    urssafRequise: !st?.urssaf_non_requise,
    inactif: st?.travaille_actuellement === false,
    dateDernierChantier: st?.date_dernier_chantier || null,
  };
}
