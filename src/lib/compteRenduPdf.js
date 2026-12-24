// PDF d'un compte rendu de chantier (texte + actions Chantier / BE).
import jsPDF from 'jspdf';
import { format, parseISO } from 'date-fns';
import { fr } from 'date-fns/locale';

const formatDate = (d) => { try { return format(parseISO(d), 'dd/MM/yyyy', { locale: fr }); } catch { return ''; } };

/**
 * @param {Object} cr compte rendu
 * @param {string} nomChantier
 * @param {Array<{ titre: string, lignes: Array }>} groupesActions ex. [{ titre: 'Chantier', lignes }, { titre: 'BE', lignes }]
 */
export function telechargerCompteRenduPdf(cr, nomChantier, groupesActions = []) {
  const doc = new jsPDF();
  const marge = 20;
  const largeur = 170;
  let y = 20;

  const sautSiBesoin = (hauteur) => {
    if (y + hauteur > 280) { doc.addPage(); y = 20; }
  };

  const bloc = (titre, texte) => {
    if (!texte || !String(texte).trim()) return;
    const lignes = doc.splitTextToSize(String(texte), largeur - 5);
    sautSiBesoin(10 + lignes.length * 5);
    doc.setFontSize(12); doc.setFont(undefined, 'bold');
    doc.text(titre, marge, y); y += 7;
    doc.setFontSize(10); doc.setFont(undefined, 'normal');
    doc.text(lignes, marge + 5, y);
    y += lignes.length * 5 + 5;
  };

  doc.setFontSize(16); doc.setFont(undefined, 'bold');
  doc.text('Compte rendu de chantier', marge, y); y += 10;
  doc.setFontSize(11); doc.setFont(undefined, 'normal');
  doc.text(`Chantier : ${nomChantier || '-'}`, marge, y); y += 6;
  doc.text(`Objet : ${cr.titre || '-'}`, marge, y); y += 6;
  if (cr.date) { doc.text(`Date : ${formatDate(cr.date)}`, marge, y); y += 6; }
  y += 4;

  bloc('Participants', cr.participants);
  bloc('Description', cr.description);
  bloc('Observations', cr.observations);
  bloc('Décisions', cr.decisions);

  groupesActions.filter((g) => g.lignes?.length).forEach((g) => {
    sautSiBesoin(14);
    doc.setFontSize(12); doc.setFont(undefined, 'bold');
    doc.text(`Actions - ${g.titre}`, marge, y); y += 7;
    doc.setFontSize(10); doc.setFont(undefined, 'normal');
    g.lignes.forEach((l) => {
      const details = [l.qui && `Qui : ${l.qui}`, l.date_prevue && `Pour le ${formatDate(l.date_prevue)}`].filter(Boolean).join(' · ');
      const texte = `${l.checked ? '[x]' : '[ ]'} ${l.texte || ''}${details ? `  (${details})` : ''}`;
      const lignes = doc.splitTextToSize(texte, largeur - 5);
      sautSiBesoin(lignes.length * 5 + 2);
      doc.text(lignes, marge + 5, y);
      y += lignes.length * 5 + 2;
    });
    y += 4;
  });

  if (cr.photos?.length) {
    sautSiBesoin(8);
    doc.setFontSize(10);
    doc.text(`${cr.photos.length} photo(s) dans l'album du chantier.`, marge, y);
  }

  doc.save(`compte-rendu-${(cr.titre || 'chantier').replace(/[^a-z0-9]/gi, '-')}.pdf`);
}
