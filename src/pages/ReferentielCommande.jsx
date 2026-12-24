// Référentiel Commande : modèles de commandes de la société, édités sur place
// (même visuel que le référentiel contrôle qualité).
import React, { useMemo, useState } from 'react';
import { useReferentielCommande } from '@/context/ReferentielCommandeContext.jsx';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/use-toast';
import { Plus, Search, Package, Loader2 } from 'lucide-react';
import { ModeleCommandeEditeur } from '@/components/referentiel-commande/ModeleCommandeEditeur.jsx';

export function ReferentielCommande() {
  const { modelesCommande, addModeleCommande, updateModeleCommande, deleteModeleCommande, loading, nomsociete } = useReferentielCommande();
  const { toast } = useToast();
  const [recherche, setRecherche] = useState('');
  const [creation, setCreation] = useState(false);
  const [titreNouveau, setTitreNouveau] = useState('');
  const [nouveauId, setNouveauId] = useState(null);

  const modeles = useMemo(() => {
    const q = recherche.trim().toLowerCase();
    return (modelesCommande || [])
      .filter((m) => !q
        || m.titre?.toLowerCase().includes(q)
        || m.description?.toLowerCase().includes(q)
        || (m.commandes_types || []).some((c) => c?.nom?.toLowerCase().includes(q)))
      .sort((a, b) => (a.titre || '').localeCompare(b.titre || ''));
  }, [modelesCommande, recherche]);

  const creer = async (donnees) => {
    try {
      const { data } = await addModeleCommande({ description: '', commandes_types: [], ...donnees, nomsociete });
      setNouveauId(data?.id || null);
      return true;
    } catch (e) {
      console.error('❌ Création modèle commande:', e);
      toast({ variant: 'destructive', title: 'Création impossible', description: e.message });
      return false;
    }
  };

  const handleCreer = async () => {
    const t = titreNouveau.trim();
    if (!t) return;
    if (await creer({ titre: t })) { setTitreNouveau(''); setCreation(false); }
  };

  const handleDupliquer = (m) => creer({
    titre: `${m.titre} (copie)`, description: m.description || '', commandes_types: (m.commandes_types || []).map((c) => ({ ...c })),
  });

  const handleSupprimer = async (m) => {
    if (!window.confirm(`Supprimer le modèle « ${m.titre} » ?`)) return;
    try {
      await deleteModeleCommande(m.id);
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
          <Input placeholder="Rechercher un modèle ou une commande…" value={recherche}
            onChange={(e) => setRecherche(e.target.value)} className="pl-8" />
        </div>
        {!creation && <Button onClick={() => setCreation(true)}><Plus className="mr-2 h-4 w-4" />Nouveau modèle</Button>}
      </div>

      {creation && (
        <div className="flex flex-col sm:flex-row gap-2 p-3 rounded-lg border bg-white">
          <Input autoFocus value={titreNouveau} onChange={(e) => setTitreNouveau(e.target.value)} placeholder="Nom du modèle (ex. Maison plain-pied)"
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
            <ModeleCommandeEditeur key={m.id} modele={m} ouvertParDefaut={m.id === nouveauId}
              updateModeleCommande={updateModeleCommande}
              onDupliquer={() => handleDupliquer(m)}
              onSupprimer={() => handleSupprimer(m)} />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <div className="rounded-full bg-muted p-3 mb-4"><Package className="h-8 w-8 text-muted-foreground" /></div>
          <h3 className="text-lg font-medium">Aucun modèle trouvé</h3>
          <p className="text-muted-foreground mt-1">
            {recherche ? 'Aucun modèle ne correspond à votre recherche.' : 'Créez un premier modèle pour préparer les commandes de vos chantiers.'}
          </p>
        </div>
      )}
    </div>
  );
}
