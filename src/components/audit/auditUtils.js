// Affichage des notes d'audit
import { format, parseISO } from 'date-fns';
import { fr } from 'date-fns/locale';

/** Classes de couleur selon la note sur 20 : vert ≥ 16, orange ≥ 12, rouge en dessous. */
export function couleurNote(note) {
  if (note == null) return 'bg-slate-100 text-slate-500 border-slate-200';
  const n = Number(note);
  if (n >= 16) return 'bg-green-100 text-green-800 border-green-300';
  if (n >= 12) return 'bg-amber-100 text-amber-800 border-amber-300';
  return 'bg-red-100 text-red-800 border-red-300';
}

/** 15,5 → « 15,5 » ; null → « - » */
export const formatNote = (note) =>
  note == null ? '-' : Number(note).toLocaleString('fr-FR', { maximumFractionDigits: 1 });

export const formatDateAudit = (d) => {
  try { return format(parseISO(d), 'dd/MM/yyyy', { locale: fr }); } catch { return '-'; }
};

export const STYLES_NOTE_POINT = {
  bon: 'bg-green-500 hover:bg-green-600 text-white border-green-500',
  moyen: 'bg-amber-500 hover:bg-amber-600 text-white border-amber-500',
  mauvais: 'bg-red-500 hover:bg-red-600 text-white border-red-500',
  so: 'bg-slate-500 hover:bg-slate-600 text-white border-slate-500',
};
