// Édition sur place d'un modèle de contrôle qualité : catégories > sous-catégories > points.
// Même visuel que le contrôle qualité d'un chantier (chevron, nom, menu ⋮ sur une ligne).
// Chaque modification est enregistrée automatiquement (0,8 s après la dernière).
import React, { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/use-toast';
import { ChevronDown, ChevronRight, Pencil, Trash2, ArrowUp, ArrowDown, Plus, Copy, Loader2, Check } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';
import { MenuActionsCQ } from '@/components/controle-qualite/MenuActionsCQ.jsx';

const tableau = (x) => (Array.isArray(x) ? x : []);
const copie = (x) => JSON.parse(JSON.stringify(x));
const nbPointsCategorie = (cat) => tableau(cat.sousCategories).reduce((n, sc) => n + tableau(sc.pointsControle).length, 0);
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;

export const deplacer = (liste, index, sens) => {
  const cible = index + sens;
  if (cible < 0 || cible >= liste.length) return liste;
  const res = [...liste];
  [res[index], res[cible]] = [res[cible], res[index]];
  return res;
};

// Actions Monter / Descendre / Renommer / Supprimer communes aux trois niveaux
const actionsLigne = ({ index, total, onRenommer, onDeplacer, onSupprimer, libelleRenommer = 'Renommer' }) => [
  { label: libelleRenommer, icon: Pencil, onClick: onRenommer },
  index > 0 && { label: 'Monter', icon: ArrowUp, onClick: () => onDeplacer(-1) },
  index < total - 1 && { label: 'Descendre', icon: ArrowDown, onClick: () => onDeplacer(1) },
  { label: 'Supprimer', icon: Trash2, onClick: onSupprimer, danger: true },
];

/** Champ d'ajout rapide : Entrée valide. */
export function SaisieAjout({ placeholder, onAjouter, petit = false }) {
  const [texte, setTexte] = useState('');
  const valider = () => {
    const t = texte.trim();
    if (!t) return;
    onAjouter(t);
    setTexte('');
  };
  return (
    <div className="flex items-center gap-2">
      <Input value={texte} onChange={(e) => setTexte(e.target.value)} placeholder={placeholder}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); valider(); } }}
        className={`${petit ? 'h-8 text-sm' : 'h-9'} bg-white flex-1`} />
      <Button type="button" size="sm" variant="outline" onClick={valider} disabled={!texte.trim()} className={petit ? 'h-8' : 'h-9'}>
        <Plus className="h-4 w-4 sm:mr-1" /><span className="hidden sm:inline">Ajouter</span>
      </Button>
    </div>
  );
}

/** Nom modifiable sur place (Entrée / sortie du champ valide, Échap annule). */
export function NomEditable({ valeur, enEdition, onValider, onAnnuler, className }) {
  const [texte, setTexte] = useState(valeur);
  useEffect(() => { if (enEdition) setTexte(valeur); }, [enEdition, valeur]);
  if (!enEdition) return <span className={className}>{valeur || <em className="text-slate-400 font-normal">Sans nom</em>}</span>;
  const valider = () => { const t = texte.trim(); if (t && t !== valeur) onValider(t); else onAnnuler(); };
  return (
    <Input autoFocus value={texte} onChange={(e) => setTexte(e.target.value)} onBlur={valider}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => { if (e.key === 'Enter') valider(); if (e.key === 'Escape') onAnnuler(); }}
      className="h-8 flex-1 min-w-0" />
  );
}

/** Point de contrôle : libellé + description, modifiables sur place. */
function LignePoint({ point, index, total, onMaj, onDeplacer, onSupprimer }) {
  const [edition, setEdition] = useState(false);
  const [libelle, setLibelle] = useState(point.libelle || '');
  const [description, setDescription] = useState(point.description || '');

  const ouvrir = () => { setLibelle(point.libelle || ''); setDescription(point.description || ''); setEdition(true); };
  const valider = () => {
    if (!libelle.trim()) return;
    onMaj({ ...point, libelle: libelle.trim(), description: description.trim() });
    setEdition(false);
  };

  if (edition) {
    return (
      <div className="p-2 rounded-md border bg-white space-y-2">
        <Input autoFocus value={libelle} onChange={(e) => setLibelle(e.target.value)} placeholder="Libellé du point"
          onKeyDown={(e) => { if (e.key === 'Enter') valider(); if (e.key === 'Escape') setEdition(false); }} className="h-8 text-sm" />
        <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description (facultatif)"
          onKeyDown={(e) => { if (e.key === 'Enter') valider(); if (e.key === 'Escape') setEdition(false); }} className="h-8 text-sm" />
        <div className="flex justify-end gap-2">
          <Button type="button" size="sm" variant="ghost" onClick={() => setEdition(false)}>Annuler</Button>
          <Button type="button" size="sm" onClick={valider} disabled={!libelle.trim()}>Valider</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-2 py-1.5 pl-2 pr-1 rounded-md hover:bg-white">
      <span className="mt-2 h-1.5 w-1.5 rounded-full bg-slate-400 flex-shrink-0" />
      <button type="button" onClick={ouvrir} className="flex-1 min-w-0 text-left" title="Modifier le point">
        <p className="text-sm text-slate-800 leading-snug break-words">{point.libelle || <em className="text-slate-400">Point sans libellé</em>}</p>
        {point.description && <p className="text-xs text-slate-500 break-words">{point.description}</p>}
      </button>
      <MenuActionsCQ titre="Actions sur le point" actions={actionsLigne({
        index, total, libelleRenommer: 'Modifier', onRenommer: ouvrir, onDeplacer, onSupprimer,
      })} />
    </div>
  );
}

/** Sous-catégorie : en-tête repliable + points + ajout d'un point. */
function BlocSousCategorie({ sc, index, total, onMaj, onDeplacer, onSupprimer }) {
  const [ouvert, setOuvert] = useState(false);
  const [renommage, setRenommage] = useState(false);
  const points = tableau(sc.pointsControle);
  const majPoints = (fn) => onMaj({ ...sc, pointsControle: fn(points) });

  return (
    <div className="rounded-md border bg-slate-50/70">
      <div className="flex items-center gap-1 px-2 py-1.5 cursor-pointer hover:bg-slate-100/70 rounded-md" onClick={() => !renommage && setOuvert((o) => !o)}>
        <span className="h-7 w-7 flex items-center justify-center flex-shrink-0 text-slate-600">
          {ouvert ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        </span>
        <div className="flex-1 min-w-0 flex items-center gap-2">
          <NomEditable valeur={sc.nom} enEdition={renommage} className="text-sm font-medium text-slate-700 leading-snug break-words"
            onValider={(nom) => { onMaj({ ...sc, nom }); setRenommage(false); }} onAnnuler={() => setRenommage(false)} />
          {!renommage && <span className="text-xs text-slate-500 whitespace-nowrap">{pluriel(points.length, 'point')}</span>}
        </div>
        <MenuActionsCQ titre="Actions sur la sous-catégorie" actions={actionsLigne({
          index, total, onRenommer: () => setRenommage(true), onDeplacer,
          onSupprimer: () => { if (!points.length || window.confirm(`Supprimer « ${sc.nom} » et ses ${points.length} point(s) ?`)) onSupprimer(); },
        })} />
      </div>
      {ouvert && (
        <div className="px-2 pb-2 pl-4 sm:pl-9 space-y-1">
          {points.map((p, i) => (
            <LignePoint key={p.id} point={p} index={i} total={points.length}
              onMaj={(np) => majPoints((l) => l.map((x) => (x.id === p.id ? np : x)))}
              onDeplacer={(sens) => majPoints((l) => deplacer(l, i, sens))}
              onSupprimer={() => majPoints((l) => l.filter((x) => x.id !== p.id))} />
          ))}
          <div className="pt-1">
            <SaisieAjout petit placeholder="Nouveau point de contrôle…"
              onAjouter={(libelle) => majPoints((l) => [...l, { id: uuidv4(), libelle, description: '' }])} />
          </div>
        </div>
      )}
    </div>
  );
}

/** Catégorie : en-tête repliable + sous-catégories + ajout d'une sous-catégorie. */
function BlocCategorie({ cat, index, total, onMaj, onDeplacer, onSupprimer }) {
  const [ouvert, setOuvert] = useState(false);
  const [renommage, setRenommage] = useState(false);
  const sousCats = tableau(cat.sousCategories);
  const nbPoints = nbPointsCategorie(cat);
  const majSousCats = (fn) => onMaj({ ...cat, sousCategories: fn(sousCats) });

  return (
    <div className="rounded-lg border border-l-4 border-l-blue-500 bg-white shadow-sm">
      <div className="px-2 py-2 sm:px-3 cursor-pointer hover:bg-slate-50 rounded-lg" onClick={() => !renommage && setOuvert((o) => !o)}>
        <div className="flex items-center gap-1">
          <span className="h-8 w-8 flex items-center justify-center flex-shrink-0 text-slate-600">
            {ouvert ? <ChevronDown className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
          </span>
          <NomEditable valeur={cat.nom} enEdition={renommage} className="flex-1 min-w-0 text-base font-semibold text-slate-800 leading-snug break-words"
            onValider={(nom) => { onMaj({ ...cat, nom }); setRenommage(false); }} onAnnuler={() => setRenommage(false)} />
          <MenuActionsCQ titre="Actions sur la catégorie" actions={actionsLigne({
            index, total, onRenommer: () => setRenommage(true), onDeplacer,
            onSupprimer: () => { if (!sousCats.length || window.confirm(`Supprimer « ${cat.nom} », ses ${sousCats.length} sous-catégorie(s) et ${nbPoints} point(s) ?`)) onSupprimer(); },
          })} />
        </div>
        <p className="pl-9 text-xs text-slate-500">{pluriel(sousCats.length, 'sous-catégorie')} · {pluriel(nbPoints, 'point')}</p>
      </div>
      {ouvert && (
        <div className="px-2 pb-3 sm:px-3 sm:pl-9 space-y-2">
          {sousCats.map((sc, i) => (
            <BlocSousCategorie key={sc.id} sc={sc} index={i} total={sousCats.length}
              onMaj={(nsc) => majSousCats((l) => l.map((x) => (x.id === sc.id ? nsc : x)))}
              onDeplacer={(sens) => majSousCats((l) => deplacer(l, i, sens))}
              onSupprimer={() => majSousCats((l) => l.filter((x) => x.id !== sc.id))} />
          ))}
          <SaisieAjout petit placeholder="Nouvelle sous-catégorie…"
            onAjouter={(nom) => majSousCats((l) => [...l, { id: uuidv4(), nom, pointsControle: [] }])} />
        </div>
      )}
    </div>
  );
}

/** Un modèle CQ : en-tête repliable, catégories éditables, enregistrement automatique. */
export function ModeleCQEditeur({ modele, ouvertParDefaut = false, updateModeleCQ, onDupliquer, onSupprimer }) {
  const { toast } = useToast();
  const [ouvert, setOuvert] = useState(ouvertParDefaut);
  const [renommage, setRenommage] = useState(false);
  const [brouillon, setBrouillon] = useState(() => ({ titre: modele.titre || '', categories: copie(tableau(modele.categories)) }));
  const [etat, setEtat] = useState('ok'); // ok | attente | enregistrement | erreur
  const timer = useRef(null);
  const enAttente = useRef(false);

  // Recharge depuis la base seulement s'il n'y a pas de modification en attente
  useEffect(() => {
    if (!enAttente.current) setBrouillon({ titre: modele.titre || '', categories: copie(tableau(modele.categories)) });
  }, [modele]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const enregistrer = (suivant) => {
    setBrouillon(suivant);
    enAttente.current = true;
    setEtat('attente');
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      setEtat('enregistrement');
      try {
        await updateModeleCQ(modele.id, { titre: suivant.titre, categories: suivant.categories });
        enAttente.current = false;
        setEtat('ok');
      } catch (e) {
        console.error('❌ Enregistrement modèle CQ:', e);
        setEtat('erreur');
        toast({ variant: 'destructive', title: 'Modèle non enregistré', description: e.message });
      }
    }, 800);
  };

  const cats = brouillon.categories;
  const majCats = (fn) => enregistrer({ ...brouillon, categories: fn(cats) });
  const nbPoints = cats.reduce((n, c) => n + nbPointsCategorie(c), 0);

  return (
    <div className="rounded-xl border bg-slate-50/60 shadow-sm">
      <div className="px-3 py-3 sm:px-4 cursor-pointer hover:bg-slate-100/60 rounded-xl" onClick={() => !renommage && setOuvert((o) => !o)}>
        <div className="flex items-center gap-1">
          <span className="h-8 w-8 flex items-center justify-center flex-shrink-0 text-slate-700">
            {ouvert ? <ChevronDown className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
          </span>
          <NomEditable valeur={brouillon.titre} enEdition={renommage} className="flex-1 min-w-0 text-lg font-bold text-slate-900 leading-snug break-words"
            onValider={(titre) => { enregistrer({ ...brouillon, titre }); setRenommage(false); }} onAnnuler={() => setRenommage(false)} />
          <span className="w-5 flex justify-center text-slate-400" title={etat === 'erreur' ? 'Erreur d’enregistrement' : etat === 'ok' ? 'Enregistré' : 'Enregistrement…'}>
            {etat === 'ok' ? <Check className="h-4 w-4 text-green-600" /> : etat === 'erreur' ? <span className="text-red-600 font-bold">!</span> : <Loader2 className="h-4 w-4 animate-spin" />}
          </span>
          <MenuActionsCQ titre="Actions sur le modèle" actions={[
            { label: 'Renommer', icon: Pencil, onClick: () => setRenommage(true) },
            onDupliquer && { label: 'Dupliquer', icon: Copy, onClick: onDupliquer },
            { label: 'Supprimer le modèle', icon: Trash2, onClick: onSupprimer, danger: true },
          ]} />
        </div>
        <p className="pl-9 text-xs text-slate-500">{pluriel(cats.length, 'catégorie')} · {pluriel(nbPoints, 'point')}</p>
      </div>

      {ouvert && (
        <div className="px-2 pb-3 sm:px-4 space-y-2">
          {cats.length === 0 && <p className="text-sm text-slate-500 italic px-1">Ce modèle est vide : ajoutez une première catégorie.</p>}
          {cats.map((c, i) => (
            <BlocCategorie key={c.id} cat={c} index={i} total={cats.length}
              onMaj={(nc) => majCats((l) => l.map((x) => (x.id === c.id ? nc : x)))}
              onDeplacer={(sens) => majCats((l) => deplacer(l, i, sens))}
              onSupprimer={() => majCats((l) => l.filter((x) => x.id !== c.id))} />
          ))}
          <SaisieAjout placeholder="Nouvelle catégorie (ex. CHARPENTE & COUVERTURE)…"
            onAjouter={(nom) => majCats((l) => [...l, { id: uuidv4(), nom, sousCategories: [] }])} />
        </div>
      )}
    </div>
  );
}
