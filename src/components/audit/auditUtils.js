// Affichage des notes d'audit
import { format, parseISO } from 'date-fns';
import { fr } from 'date-fns/locale';

/** Classes de couleur selon le pourcentage : vert ≥ 80 %, orange ≥ 60 %, rouge en dessous. */
export function couleurNote(note) {
  if (note == null) return 'bg-slate-100 text-slate-500 border-slate-200';
  const n = Number(note);
  if (n >= 80) return 'bg-green-100 text-green-800 border-green-300';
  if (n >= 60) return 'bg-amber-100 text-amber-800 border-amber-300';
  return 'bg-red-100 text-red-800 border-red-300';
}

/** 82.4 → « 82 % » ; null → « - » */
export const formatNote = (pourcentage) =>
  pourcentage == null ? '-' : `${Math.round(Number(pourcentage))} %`;

export const formatDateAudit = (d) => {
  try { return format(parseISO(d), 'dd/MM/yyyy', { locale: fr }); } catch { return '-'; }
};

export const STYLES_NOTE_POINT = {
  bon: 'bg-green-500 hover:bg-green-600 text-white border-green-500',
  moyen: 'bg-amber-500 hover:bg-amber-600 text-white border-amber-500',
  mauvais: 'bg-red-500 hover:bg-red-600 text-white border-red-500',
  so: 'bg-slate-500 hover:bg-slate-600 text-white border-slate-500',
};
