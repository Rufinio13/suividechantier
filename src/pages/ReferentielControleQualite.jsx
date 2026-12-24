// Référentiel Contrôle Qualité : modèles de la société, édités sur place
// (catégories > sous-catégories > points), même visuel que le contrôle qualité d'un chantier.
import React, { useMemo, useState } from 'react';
import { useReferentielCQ } from '@/context/ReferentielCQContext.jsx';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/use-toast';
import { Plus, Search, ShieldCheck, Loader2 } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';
import { ModeleCQEditeur } from '@/components/referentiel-cq/ModeleCQEditeur.jsx';

// Copie d'un modèle avec de nouveaux identifiants (les contrôles existants restent liés à l'original)
const nouveauxIds = (categories = []) => (categories || []).map((c) => ({
  ...c,
  id: uuidv4(),
  sousCategories: (c.sousCategories || []).map((sc) => ({
    ...sc,
    id: uuidv4(),
    pointsControle: (sc.pointsControle || []).map((p) => ({ ...p, id: uuidv4() })),
  })),
}));

export function ReferentielControleQualite() {
  const { modelesCQ, addModeleCQ, updateModeleCQ, deleteModeleCQ, loading, nomsociete } = useReferentielCQ();
  const { toast } = useToast();
  const [recherche, setRecherche] = useState('');
  const [creation, setCreation] = useState(false);
  const [titreNouveau, setTitreNouveau] = useState('');
  const [nouveauId, setNouveauId] = useState(null); // modèle à ouvrir juste après sa création

  const modeles = useMemo(() => {
    const q = recherche.trim().toLowerCase();
    return (modelesCQ || [])
      .filter((m) => !q
        || m.titre?.toLowerCase().includes(q)
        || (m.categories || []).some((c) => c?.nom?.toLowerCase().includes(q)
          || (c.sousCategories || []).some((sc) => sc?.nom?.toLowerCase().includes(q)
            || (sc.pointsControle || []).some((p) => p?.libelle?.toLowerCase().includes(q)))))
      .sort((a, b) => (a.titre || '').localeCompare(b.titre || ''));
  }, [modelesCQ, recherche]);

  const creer = async (titre, categories = []) => {
    try {
      const { data } = await addModeleCQ({ titre, categories, nomsociete });
      setNouveauId(data?.id || null);
      return true;
    } catch (e) {
      console.error('❌ Création modèle CQ:', e);
      toast({ variant: 'destructive', title: 'Création impossible', description: e.message });
      return false;
    }
  };

  const handleCreer = async () => {
    const t = titreNouveau.trim();
    if (!t) return;
    if (await creer(t)) { setTitreNouveau(''); setCreation(false); }
  };

  const handleDupliquer = (modele) => creer(`${modele.titre} (copie)`, nouveauxIds(modele.categories));

  const handleSupprimer = async (modele) => {
    if (!window.confirm(`Supprimer le modèle « ${modele.titre} » ?`)) return;
    try {
      await deleteModeleCQ(modele.id);
      toast({ title: 'Modèle supprimé' });
    } catch (e) {
      toast({ variant: 'destructive', title: 'Suppression impossible', description: e.message });
    }
  };

  if (loading) {
    return <div className="flex justify-center items-center h-40 text-slate-500"><Loader2 className="h-5 w-5 mr-2 animate-spin" />Chargement du référentiel…</div>;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center gap-2">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Rechercher un modèle, une catégorie, un point…" value={recherche}
            onChange={(e) => setRecherche(e.target.value)} className="pl-8" />
        </div>
        {!creation && <Button onClick={() => setCreation(true)}><Plus className="mr-2 h-4 w-4" />Nouveau modèle</Button>}
      </div>

      {creation && (
        <div className="flex flex-col sm:flex-row gap-2 p-3 rounded-lg border bg-white">
          <Input autoFocus value={titreNouveau} onChange={(e) => setTitreNouveau(e.target.value)} placeholder="Nom du modèle (ex. Maison ossature bois)"
            onKeyDown={(e) => { if (e.key === 'Enter') handleCreer(); if (e.key === 'Escape') setCreation(false); }} className="flex-1" />
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => { setCreation(false); setTitreNouveau(''); }}>Annuler</Button>
            <Button onClick={handleCreer} disabled={!titreNouveau.trim()}>Créer</Button>
          </div>
        </div>
      )}

      {modeles.length > 0 ? (
        <div className="space-y-3">
          {modeles.map((m) => (
            <ModeleCQEditeur key={m.id} modele={m} ouvertParDefaut={m.id === nouveauId}
              updateModeleCQ={updateModeleCQ}
              onDupliquer={() => handleDupliquer(m)}
              onSupprimer={() => handleSupprimer(m)} />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <div className="rounded-full bg-muted p-3 mb-4"><ShieldCheck className="h-8 w-8 text-muted-foreground" /></div>
          <h3 className="text-lg font-medium">Aucun modèle trouvé</h3>
          <p className="text-muted-foreground mt-1">
            {recherche ? 'Aucun modèle ne correspond à votre recherche.' : 'Créez un premier modèle pour standardiser vos contrôles.'}
          </p>
        </div>
      )}
    </div>
  );
}
