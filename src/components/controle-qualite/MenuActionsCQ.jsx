// Menu « ⋮ » des catégories du contrôle qualité : regroupe les actions secondaires
// (ajouter, renommer, supprimer) pour garder l'en-tête sur une seule ligne au téléphone.
import React, { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { MoreVertical } from 'lucide-react';

/**
 * actions : [{ label, icon: Icon, onClick, danger?: boolean }] (les entrées falsy sont ignorées)
 */
export function MenuActionsCQ({ actions = [], titre = 'Actions' }) {
  const [ouvert, setOuvert] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!ouvert) return undefined;
    const fermer = (e) => { if (ref.current && !ref.current.contains(e.target)) setOuvert(false); };
    const echap = (e) => { if (e.key === 'Escape') setOuvert(false); };
    document.addEventListener('pointerdown', fermer);
    document.addEventListener('keydown', echap);
    return () => {
      document.removeEventListener('pointerdown', fermer);
      document.removeEventListener('keydown', echap);
    };
  }, [ouvert]);

  const visibles = actions.filter(Boolean);
  if (visibles.length === 0) return null;

  return (
    <div ref={ref} className="relative" onClick={(e) => e.stopPropagation()}>
      <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-slate-500 hover:text-slate-800"
        title={titre} aria-haspopup="menu" aria-expanded={ouvert} onClick={() => setOuvert((o) => !o)}>
        <MoreVertical className="h-4 w-4" />
      </Button>
      {ouvert && (
        <div role="menu" className="absolute right-0 top-9 z-30 min-w-[210px] rounded-md border bg-white py-1 shadow-lg">
          {visibles.map(({ label, icon: Icon, onClick, danger }) => (
            <button key={label} type="button" role="menuitem"
              onClick={() => { setOuvert(false); onClick(); }}
              className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-slate-50 ${danger ? 'text-red-600' : 'text-slate-700'}`}>
              {Icon && <Icon className="h-4 w-4 flex-shrink-0" />}{label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
