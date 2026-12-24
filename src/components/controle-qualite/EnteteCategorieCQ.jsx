// En-tête d'une catégorie ou d'une sous-catégorie du contrôle qualité.
// Ligne 1 : chevron, titre, menu ⋮ (toujours sur une ligne, même au téléphone).
// Ligne 2 : barre d'avancement (vert = C, rouge = NC, gris = SO), compteur et pastilles.
import React from 'react';
import { CardHeader, CardTitle } from '@/components/ui/card';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { MenuActionsCQ } from '@/components/controle-qualite/MenuActionsCQ.jsx';

export function EnteteCategorieCQ({
  niveau = 'categorie', // 'categorie' | 'sous-categorie'
  titre,
  isExpanded,
  onToggle,
  stats,
  isComplete,
  edition = null, // { valeur, onChange, onValider, onAnnuler } pendant le renommage
  actions = [],
  titreMenu = 'Actions',
}) {
  const sous = niveau === 'sous-categorie';
  const { totalPoints, conformes, nonConformes, sansObjet } = stats;
  const nbVerifies = conformes + nonConformes + sansObjet;
  const largeur = (n) => `${(n / totalPoints) * 100}%`;
  const retrait = sous ? 'pl-8' : 'pl-9';

  return (
    <CardHeader
      className={`cursor-pointer transition-colors ${sous ? 'px-2 py-2 sm:px-3' : 'px-3 py-3 sm:px-4'} ${
        isComplete ? 'hover:bg-emerald-100/70' : 'hover:bg-slate-100/60'}`}
      onClick={onToggle}
    >
      <div className="flex items-center gap-1">
        <span className={`${sous ? 'h-7 w-7' : 'h-8 w-8'} flex items-center justify-center flex-shrink-0 text-slate-600`} aria-hidden="true">
          {isExpanded ? <ChevronDown className={sous ? 'h-4 w-4' : 'h-5 w-5'} /> : <ChevronRight className={sous ? 'h-4 w-4' : 'h-5 w-5'} />}
        </span>

        {edition ? (
          <div className="flex-1 min-w-0" onClick={(e) => e.stopPropagation()}>
            <input
              type="text"
              value={edition.valeur}
              onChange={(e) => edition.onChange(e.target.value)}
              onBlur={edition.onValider}
              onKeyDown={(e) => {
                if (e.key === 'Enter') edition.onValider();
                if (e.key === 'Escape') edition.onAnnuler();
              }}
              className={`w-full px-2 py-1 border rounded ${sous ? 'text-sm font-medium' : 'text-base font-semibold'}`}
              autoFocus
            />
          </div>
        ) : sous ? (
          <h4 className="flex-1 min-w-0 text-sm font-medium text-slate-700 leading-snug break-words">{titre}</h4>
        ) : (
          <CardTitle className="flex-1 min-w-0 text-base sm:text-lg font-semibold text-slate-800 leading-snug break-words">{titre}</CardTitle>
        )}

        <MenuActionsCQ titre={titreMenu} actions={actions} />
      </div>

      {totalPoints > 0 ? (
        <div className={`${sous ? 'mt-1.5' : 'mt-2'} ${retrait} pr-1 space-y-1.5`}>
          <div className="flex items-center gap-3">
            <div
              className={`flex-1 ${sous ? 'h-1.5' : 'h-2'} rounded-full bg-slate-200 overflow-hidden flex`}
              role="progressbar" aria-valuemin={0} aria-valuemax={totalPoints} aria-valuenow={nbVerifies}
              title={`${nbVerifies} point(s) vérifié(s) sur ${totalPoints}`}
            >
              <div className="h-full bg-green-500" style={{ width: largeur(conformes) }} />
              <div className="h-full bg-red-500" style={{ width: largeur(nonConformes) }} />
              <div className="h-full bg-slate-400" style={{ width: largeur(sansObjet) }} />
            </div>
            <span className={`text-xs font-medium whitespace-nowrap ${isComplete ? 'text-emerald-700' : 'text-slate-600'}`}>
              {nbVerifies}/{totalPoints}{isComplete ? ' ✓' : ' vérifiés'}
            </span>
          </div>
          {nbVerifies > 0 && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
              {conformes > 0 && <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-green-500" />{conformes} C</span>}
              {nonConformes > 0 && <span className="inline-flex items-center gap-1 font-medium text-red-700"><span className="h-2 w-2 rounded-full bg-red-500" />{nonConformes} NC</span>}
              {sansObjet > 0 && <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-slate-400" />{sansObjet} SO</span>}
            </div>
          )}
        </div>
      ) : (
        <p className={`mt-1 ${retrait} text-xs text-slate-400 italic`}>Aucun point de contrôle</p>
      )}
    </CardHeader>
  );
}
