// Édition sur place d'un modèle de commandes : titre, description et liste ordonnée
// de commandes types { nom, delai_semaines }. Même visuel que le référentiel CQ.
// Enregistrement automatique 0,8 s après la dernière modification.
import React, { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/use-toast';
import { ChevronDown, ChevronRight, Pencil, Trash2, ArrowUp, ArrowDown, Plus, Copy, Loader2, Check, FileText } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';
import { MenuActionsCQ } from '@/components/controle-qualite/MenuActionsCQ.jsx';
import { NomEditable, deplacer } from '@/components/referentiel-cq/ModeleCQEditeur.jsx';

const DELAI_DEFAUT = 4;
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;

// Les lignes reçoivent un identifiant local (clé d'affichage) qui n'est pas enregistré
const avecIds = (lignes) => (Array.isArray(lignes) ? lignes : []).map((c) => ({ ...c, _id: uuidv4() }));
const sansIds = (lignes) => lignes.map(({ _id, id, ...reste }) => reste);
const delaiValide = (v) => Math.max(1, parseInt(v, 10) || DELAI_DEFAUT);

/** Champ délai compact : − 4 sem. + */
function ChampDelai({ valeur, onChange }) {
  return (
    <div className="flex items-center rounded-md border bg-white h-8 flex-shrink-0">
      <button type="button" className="px-2 h-full text-slate-500 hover:text-slate-900 disabled:opacity-30"
        onClick={() => onChange(Math.max(1, valeur - 1))} disabled={valeur <= 1} aria-label="Moins une semaine">−</button>
      <input type="number" min="1" value={valeur} onChange={(e) => onChange(delaiValide(e.target.value))}
        className="w-9 text-center text-sm bg-transparent outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none" aria-label="Délai en semaines" />
      <span className="text-xs text-slate-500 pr-1">sem.</span>
      <button type="button" className="px-2 h-full text-slate-500 hover:text-slate-900"
        onClick={() => onChange(valeur + 1)} aria-label="Plus une semaine">+</button>
    </div>
  );
}

/** Une commande type : numéro, nom (modifiable sur place), délai, menu ⋮. */
function LigneCommande({ ligne, index, total, onMaj, onDeplacer, onSupprimer }) {
  const [renommage, setRenommage] = useState(false);
  return (
    <div className="flex flex-wrap sm:flex-nowrap items-center gap-x-2 gap-y-1.5 py-1.5 pl-2 pr-1 rounded-md hover:bg-white">
      <span className="w-6 text-sm text-slate-500 flex-shrink-0">{index + 1}.</span>
      <div className="flex-1 min-w-0 flex" onDoubleClick={() => setRenommage(true)}>
        <NomEditable valeur={ligne.nom} enEdition={renommage} className="text-sm text-slate-800 leading-snug break-words"
          onValider={(nom) => { onMaj({ ...ligne, nom }); setRenommage(false); }} onAnnuler={() => setRenommage(false)} />
      </div>
      <div className="flex items-center gap-1 ml-8 sm:ml-0">
        <ChampDelai valeur={delaiValide(ligne.delai_semaines)} onChange={(v) => onMaj({ ...ligne, delai_semaines: v })} />
        <MenuActionsCQ titre="Actions sur la commande" actions={[
          { label: 'Renommer', icon: Pencil, onClick: () => setRenommage(true) },
          index > 0 && { label: 'Monter', icon: ArrowUp, onClick: () => onDeplacer(-1) },
          index < total - 1 && { label: 'Descendre', icon: ArrowDown, onClick: () => onDeplacer(1) },
          { label: 'Supprimer', icon: Trash2, onClick: onSupprimer, danger: true },
        ]} />
      </div>
    </div>
  );
}

/** Ajout d'une commande : nom + délai, Entrée valide. */
function AjoutCommande({ onAjouter }) {
  const [nom, setNom] = useState('');
  const [delai, setDelai] = useState(DELAI_DEFAUT);
  const valider = () => {
    const t = nom.trim();
    if (!t) return;
    onAjouter({ nom: t, delai_semaines: delai });
    setNom('');
  };
  return (
    <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 pt-1">
      <Input value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Nouvelle commande (ex. Menuiseries intérieures)…"
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); valider(); } }} className="h-8 text-sm bg-white flex-1 min-w-[180px]" />
      <ChampDelai valeur={delai} onChange={setDelai} />
      <Button type="button" size="sm" variant="outline" onClick={valider} disabled={!nom.trim()} className="h-8">
        <Plus className="h-4 w-4 sm:mr-1" /><span className="hidden sm:inline">Ajouter</span>
      </Button>
    </div>
  );
}

export function ModeleCommandeEditeur({ modele, ouvertParDefaut = false, updateModeleCommande, onDupliquer, onSupprimer }) {
  const { toast } = useToast();
  const [ouvert, setOuvert] = useState(ouvertParDefaut);
  const [renommage, setRenommage] = useState(false);
  const [editionDescription, setEditionDescription] = useState(false);
  const [brouillon, setBrouillon] = useState(() => ({
    titre: modele.titre || '', description: modele.description || '', lignes: avecIds(modele.commandes_types),
  }));
  const [etat, setEtat] = useState('ok');
  const timer = useRef(null);
  const enAttente = useRef(false);

  useEffect(() => {
    if (enAttente.current) return;
    setBrouillon((b) => {
      // Même contenu (retour de notre propre enregistrement) : on garde les lignes telles quelles
      const identique = b.titre === (modele.titre || '') && b.description === (modele.description || '')
        && JSON.stringify(sansIds(b.lignes)) === JSON.stringify(sansIds(modele.commandes_types || []));
      return identique ? b : { titre: modele.titre || '', description: modele.description || '', lignes: avecIds(modele.commandes_types) };
    });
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
        await updateModeleCommande(modele.id, {
          titre: suivant.titre, description: suivant.description, commandes_types: sansIds(suivant.lignes),
        });
        enAttente.current = false;
        setEtat('ok');
      } catch (e) {
        console.error('❌ Enregistrement modèle commande:', e);
        setEtat('erreur');
        toast({ variant: 'destructive', title: 'Modèle non enregistré', description: e.message });
      }
    }, 800);
  };

  const lignes = brouillon.lignes;
  const majLignes = (fn) => enregistrer({ ...brouillon, lignes: fn(lignes) });
  const delaiMax = lignes.reduce((m, l) => Math.max(m, delaiValide(l.delai_semaines)), 0);

  return (
    <div className="rounded-xl border border-l-4 border-l-blue-500 bg-white shadow-sm">
      <div className="px-3 py-3 sm:px-4 cursor-pointer hover:bg-slate-50 rounded-xl" onClick={() => !renommage && !editionDescription && setOuvert((o) => !o)}>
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
            { label: brouillon.description ? 'Modifier la description' : 'Ajouter une description', icon: FileText, onClick: () => { setEditionDescription(true); setOuvert(true); } },
            onDupliquer && { label: 'Dupliquer', icon: Copy, onClick: onDupliquer },
            { label: 'Supprimer le modèle', icon: Trash2, onClick: onSupprimer, danger: true },
          ]} />
        </div>
        <p className="pl-9 text-xs text-slate-500">
          {pluriel(lignes.length, 'commande')}{lignes.length > 0 && ` · délai le plus long : ${delaiMax} sem.`}
        </p>
        {brouillon.description && !editionDescription && (
          <p className="pl-9 mt-1 text-sm text-slate-600 break-words">{brouillon.description}</p>
        )}
      </div>

      {editionDescription && (
        <div className="px-3 pb-2 sm:px-4 sm:pl-12" onClick={(e) => e.stopPropagation()}>
          <NomEditable valeur={brouillon.description} enEdition
            onValider={(description) => { enregistrer({ ...brouillon, description }); setEditionDescription(false); }}
            onAnnuler={() => setEditionDescription(false)} />
        </div>
      )}

      {ouvert && (
        <div className="px-2 pb-3 sm:px-4 sm:pl-12 space-y-0.5">
          {lignes.length === 0 && <p className="text-sm text-slate-500 italic px-1 pb-1">Aucune commande : ajoutez la première ci-dessous.</p>}
          {lignes.map((l, i) => (
            <LigneCommande key={l._id} ligne={l} index={i} total={lignes.length}
              onMaj={(nl) => majLignes((ls) => ls.map((x) => (x._id === l._id ? nl : x)))}
              onDeplacer={(sens) => majLignes((ls) => deplacer(ls, i, sens))}
              onSupprimer={() => majLignes((ls) => ls.filter((x) => x._id !== l._id))} />
          ))}
          <AjoutCommande onAjouter={(c) => majLignes((ls) => [...ls, { ...c, _id: uuidv4() }])} />
          <p className="text-[11px] text-slate-500 pt-1">
            À l’application du modèle sur un chantier, ces commandes sont créées dans cet ordre : il ne reste qu’à choisir le fournisseur et la date de livraison.
          </p>
        </div>
      )}
    </div>
  );
}
