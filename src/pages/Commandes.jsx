import React, { useState, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useChantier } from '@/context/ChantierContext.jsx';
import { useCommandes } from '@/context/CommandesContext.jsx';
import { useReferentielCommande } from '@/context/ReferentielCommandeContext.jsx';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ArrowLeft, Plus, Eye, EyeOff, Package, BookOpen, LayoutGrid, Table as TableIcon } from 'lucide-react';
import { CommandeForm } from '@/components/commandes/CommandeForm.jsx';
import { CommandeItem } from '@/components/commandes/CommandeItem.jsx';
import { CommandesTable } from '@/components/commandes/CommandesTable.jsx';
import { format, parseISO, isBefore, startOfDay } from 'date-fns';
import { fr } from 'date-fns/locale';

const CLE_VUE = 'commandes.vue';
const lireVue = () => {
  try { return localStorage.getItem(CLE_VUE) === 'tableau' ? 'tableau' : 'cartes'; } catch { return 'cartes'; }
};

export function Commandes({ isEmbedded = false, embeddedChantierId = null }) {
  const params = useParams();
  const chantierId = isEmbedded ? embeddedChantierId : params.id;

  const { chantiers } = useChantier();
  const { commandes, setCommandes, addCommande, updateCommande, deleteCommande, loading } = useCommandes(); // ✅ MODIFIÉ : Ajouter setCommandes
  const { modelesCommande } = useReferentielCommande();
  const { fournisseurs = [] } = useChantier();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [editingCommande, setEditingCommande] = useState(null);
  const [masquerLivrees, setMasquerLivrees] = useState(true);
  const [vue, setVue] = useState(lireVue);

  const changerVue = (v) => {
    setVue(v);
    try { localStorage.setItem(CLE_VUE, v); } catch { /* stockage indisponible */ }
  };

  const chantier = useMemo(() => chantiers.find(c => c.id === chantierId), [chantiers, chantierId]);

  // Rouge si date prévisionnelle dépassée ET pas encore commandée
  const isCommandeEnRetard = (commande) => {
    if (commande.date_commande_reelle) return false;
    if (!commande.date_commande_previsionnelle) return false;
    const datePrevisionnelle = parseISO(commande.date_commande_previsionnelle);
    return isBefore(datePrevisionnelle, startOfDay(new Date()));
  };

  // Filtrer les commandes du chantier
  const commandesChantier = useMemo(() => {
    let filtered = commandes.filter(c => c.chantier_id === chantierId);
    
    if (masquerLivrees) {
      filtered = filtered.filter(c => !c.livraison_realisee);
    }

    // Tri : 1) commandes en retard en premier, 2) par date de commande prévisionnelle,
    // 3) commandes sans date prévisionnelle à la fin
    return [...filtered].sort((a, b) => {
      const retardA = isCommandeEnRetard(a);
      const retardB = isCommandeEnRetard(b);
      if (retardA !== retardB) return retardA ? -1 : 1;

      const dateA = a.date_commande_previsionnelle;
      const dateB = b.date_commande_previsionnelle;
      if (!dateA && !dateB) return 0;
      if (!dateA) return 1;
      if (!dateB) return -1;
      return parseISO(dateA) - parseISO(dateB);
    });
  }, [commandes, chantierId, masquerLivrees]);

  const handleOpenModal = (commande = null) => {
    setEditingCommande(commande);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingCommande(null);
  };

  const handleDeleteCommande = (id) => {
    const commandeToDelete = commandesChantier.find(c => c.id === id);
    if (
      window.confirm(
        `Êtes-vous sûr de vouloir supprimer la commande "${commandeToDelete?.nom_commande}" ?`
      )
    ) {
      deleteCommande(id);
    }
  };

  // ✅ MODIFIÉ : Mise à jour optimiste pour la checkbox
  const handleToggleLivraison = async (id, isLivree) => {
    // Mise à jour immédiate dans l'UI
    setCommandes(prev => prev.map(c => 
      c.id === id ? { ...c, livraison_realisee: isLivree } : c
    ));
    
    try {
      await updateCommande(id, { livraison_realisee: isLivree });
    } catch (error) {
      console.error('Erreur lors de la mise à jour:', error);
      alert('Erreur lors de la mise à jour de la commande');
      
      // Rollback en cas d'erreur
      setCommandes(prev => prev.map(c => 
        c.id === id ? { ...c, livraison_realisee: !isLivree } : c
      ));
    }
  };

  // Appliquer un référentiel
  const handleAppliquerTemplate = async () => {
    if (!selectedTemplateId) {
      alert('Veuillez sélectionner un référentiel');
      return;
    }

    const template = modelesCommande.find(m => m.id === selectedTemplateId);
    if (!template || !template.commandes_types || template.commandes_types.length === 0) {
      alert('Ce référentiel ne contient aucune commande');
      return;
    }

    try {
      const commandesACreer = template.commandes_types.map(ct => ({
        chantier_id: chantierId,
        modele_commande_id: template.id,
        nom_commande: ct.nom,
        fournisseur_id: null,
        date_livraison_souhaitee: null,
        delai_commande_semaines: ct.delai_semaines,
        date_commande_reelle: null,
        livraison_realisee: false,
        notes: `Créée depuis le référentiel "${template.titre}"`
      }));

      for (const commande of commandesACreer) {
        await addCommande(commande);
      }

      alert(`${commandesACreer.length} commande(s) créée(s) depuis le référentiel "${template.titre}"`);
      setIsTemplateModalOpen(false);
      setSelectedTemplateId('');
    } catch (error) {
      console.error('Erreur lors de l\'application du référentiel:', error);
      alert('Erreur lors de l\'application du référentiel');
    }
  };

  if (loading && !isEmbedded) {
    return <div className="flex justify-center items-center h-64">Chargement...</div>;
  }

  if (!chantier && !isEmbedded) {
    return (
      <div className="text-center py-10">
        <h2 className="text-2xl font-bold">Chantier non trouvé</h2>
        <Button asChild className="mt-4">
          <Link to="/chantiers"><ArrowLeft className="mr-2 h-4 w-4" />Retour</Link>
        </Button>
      </div>
    );
  }

  const pageHeader = !isEmbedded ? (
    <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
      <div>
        <Button variant="outline" size="sm" asChild className="mb-2">
          <Link to={`/chantiers/${chantierId}`}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Retour au chantier
          </Link>
        </Button>
        <h1 className="text-3xl font-bold">Commandes du Chantier</h1>
        <p className="text-muted-foreground">{chantier?.nomchantier}</p>
      </div>
    </div>
  ) : null;

  return (
    <div className={`space-y-6 ${isEmbedded ? 'py-0' : ''}`}>
      {pageHeader}

      <Card className={isEmbedded ? 'border-0 shadow-none bg-transparent' : ''}>
        {!isEmbedded && (
          <CardHeader>
            <CardTitle className="text-xl">Gestion des Commandes</CardTitle>
          </CardHeader>
        )}
        <CardContent className={`space-y-4 ${isEmbedded ? 'p-0 pt-4 sm:p-0' : ''}`}>
          
          {/* Actions */}
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div className="flex items-center space-x-2">
              <Checkbox 
                id="masquer-livrees" 
                checked={masquerLivrees}
                onCheckedChange={setMasquerLivrees}
              />
              <label htmlFor="masquer-livrees" className="text-sm font-medium cursor-pointer">
                {masquerLivrees ? <EyeOff className="inline h-4 w-4 mr-1" /> : <Eye className="inline h-4 w-4 mr-1" />}
                Masquer les commandes livrées
              </label>
            </div>

            <div className="inline-flex rounded-md border p-0.5 sm:ml-auto">
              <Button size="sm" variant={vue === 'cartes' ? 'secondary' : 'ghost'} onClick={() => changerVue('cartes')}>
                <LayoutGrid className="mr-1.5 h-4 w-4" /> Cartes
              </Button>
              <Button size="sm" variant={vue === 'tableau' ? 'secondary' : 'ghost'} onClick={() => changerVue('tableau')}>
                <TableIcon className="mr-1.5 h-4 w-4" /> Tableau
              </Button>
            </div>
            
            <div className="flex gap-2">
              {modelesCommande.length > 0 && (
                <Button onClick={() => setIsTemplateModalOpen(true)} size="sm" variant="outline">
                  <BookOpen className="mr-2 h-4 w-4" />
                  Appliquer un référentiel
                </Button>
              )}
              
              <Button onClick={() => handleOpenModal()} size="sm">
                <Plus className="mr-2 h-4 w-4" />
                Nouvelle Commande
              </Button>
            </div>
          </div>

          {/* Liste des commandes */}
          <AnimatePresence>
            {commandesChantier.length > 0 && vue === 'tableau' ? (
              <CommandesTable
                commandes={commandesChantier}
                isCommandeEnRetard={isCommandeEnRetard}
                onEdit={handleOpenModal}
                onDelete={handleDeleteCommande}
                onToggleLivraison={handleToggleLivraison}
              />
            ) : commandesChantier.length > 0 ? (
              <div className="space-y-3">
                {commandesChantier.map(commande => (
                  <CommandeItem
                    key={commande.id}
                    commande={commande}
                    isEnRetard={isCommandeEnRetard(commande)}
                    onEdit={() => handleOpenModal(commande)}
                    onDelete={() => handleDeleteCommande(commande.id)}
                    onToggleLivraison={handleToggleLivraison}
                  />
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <div className="rounded-full bg-muted p-3 mb-4">
                  <Package className="h-8 w-8 text-muted-foreground" />
                </div>
                <h3 className="text-lg font-medium">Aucune commande</h3>
                <p className="text-muted-foreground mt-1 mb-4">
                  {masquerLivrees 
                    ? "Aucune commande en attente. Les commandes livrées sont masquées."
                    : "Commencez par créer des commandes pour ce chantier."}
                </p>
                
                <div className="flex gap-2">
                  {modelesCommande.length > 0 && (
                    <Button onClick={() => setIsTemplateModalOpen(true)} variant="outline">
                      <BookOpen className="mr-2 h-4 w-4" />
                      Appliquer un référentiel
                    </Button>
                  )}
                  
                  <Button onClick={() => handleOpenModal()}>
                    <Plus className="mr-2 h-4 w-4" />
                    Créer une commande
                  </Button>
                </div>
              </div>
            )}
          </AnimatePresence>
        </CardContent>
      </Card>

      {/* Modal Formulaire Commande */}
      {isModalOpen && (
        <CommandeForm
          isOpen={isModalOpen}
          onClose={closeModal}
          commande={editingCommande}
          chantierId={chantierId}
          modelesCommande={[]}
          fournisseurs={fournisseurs}
          addCommande={addCommande}
          updateCommande={updateCommande}
        />
      )}

      {/* Modal Appliquer Template */}
      <Dialog open={isTemplateModalOpen} onOpenChange={setIsTemplateModalOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle className="flex items-center">
              <BookOpen className="mr-2 h-5 w-5 text-primary" />
              Appliquer un référentiel de commandes
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div>
              <p className="text-sm text-muted-foreground mb-4">
                Sélectionnez un référentiel pour créer automatiquement toutes ses commandes sur ce chantier.
              </p>
              
              <Select value={selectedTemplateId} onValueChange={setSelectedTemplateId}>
                <SelectTrigger>
                  <SelectValue placeholder="Choisir un référentiel..." />
                </SelectTrigger>
                <SelectContent>
                  {modelesCommande.map(modele => (
                    <SelectItem key={modele.id} value={modele.id}>
                      {modele.titre} ({modele.commandes_types?.length || 0} commandes)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {selectedTemplateId && (
              <Card className="bg-muted/40">
                <CardContent className="pt-4">
                  <p className="text-sm text-muted-foreground">
                    {modelesCommande.find(m => m.id === selectedTemplateId)?.commandes_types?.length || 0} commande(s) seront créées.
                    Vous devrez ensuite choisir le fournisseur et la date de livraison pour chaque commande.
                  </p>
                </CardContent>
              </Card>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsTemplateModalOpen(false)}>
              Annuler
            </Button>
            <Button onClick={handleAppliquerTemplate} disabled={!selectedTemplateId}>
              <BookOpen className="mr-2 h-4 w-4" />
              Appliquer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}