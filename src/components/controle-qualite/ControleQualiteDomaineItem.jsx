import React, { useState, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Plus, Trash2, Pencil } from 'lucide-react';
import { ControleQualiteSousCategorieItem } from '@/components/controle-qualite/ControleQualiteSousCategorieItem.jsx';
import { PointControleFormModal } from '@/components/controle-qualite/PointControleFormModal';
import { v4 as uuidv4 } from 'uuid';
import { EnteteCategorieCQ } from '@/components/controle-qualite/EnteteCategorieCQ.jsx';

export function ControleQualiteDomaineItem({ 
    domaine, 
    resultatsDomaine, 
    chantierId, 
    modeleId,
    onPointResultatChangeForDomaine, 
    pointsControleStructure,
    onAddPointControle,
    onUpdatePointControle,
    onDeletePointControle,
    onUpdateNomCategorie,
    onSupprimerCategorie,
    onSupprimerSousCategorie,
    onAddSousCategorie,
    documents = []
}) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isAddPointModalOpen, setIsAddPointModalOpen] = useState(false);
  const [isEditingNom, setIsEditingNom] = useState(false);
  const [editedNom, setEditedNom] = useState(domaine.nom);

  // ✅ CALCUL DES STATISTIQUES DU DOMAINE
  const stats = useMemo(() => {
    let totalPoints = 0;
    let conformes = 0;
    let nonConformes = 0;
    let sansObjet = 0;

    domaine.sousCategories?.forEach(sc => {
      const pointsControle = pointsControleStructure?.[sc.id]?.pointsControle || sc.pointsControle || [];
      totalPoints += pointsControle.length;

      pointsControle.forEach(pc => {
        const resultat = resultatsDomaine[sc.id]?.[pc.id]?.resultat;
        if (resultat === 'C' || resultat === 'Conforme') conformes++;
        if (resultat === 'NC' || resultat === 'Non conforme') nonConformes++;
        if (resultat === 'SO' || resultat === 'Sans Objet') sansObjet++;
      });
    });

    return { totalPoints, conformes, nonConformes, sansObjet };
  }, [domaine.sousCategories, resultatsDomaine, pointsControleStructure]);

  // ✅ VÉRIFIER SI TOUS LES POINTS SONT VÉRIFIÉS
  const isComplete = useMemo(() => {
    if (stats.totalPoints === 0) return false;
    const verifies = stats.conformes + stats.nonConformes + stats.sansObjet;
    return verifies === stats.totalPoints;
  }, [stats]);

  const toggleExpand = () => {
    setIsExpanded(prev => !prev);
  };

  const handleAddPointClick = () => {
    setIsAddPointModalOpen(true);
  };

  const handleSaveNewPoint = (pointData) => {
    onAddPointControle(modeleId, domaine.id, null, pointData);
    setIsAddPointModalOpen(false);
  };

  const handleSaveNomCategorie = () => {
    if (editedNom.trim() && editedNom !== domaine.nom) {
      onUpdateNomCategorie?.(modeleId, domaine.id, editedNom.trim());
    }
    setIsEditingNom(false);
  };

  const handleCancelEditNom = () => {
    setEditedNom(domaine.nom);
    setIsEditingNom(false);
  };

  return (
    <Card className={`mb-4 shadow-md border-l-4 border-l-blue-500 ${isComplete ? 'bg-emerald-50' : ''}`}>
      <EnteteCategorieCQ
        titre={domaine.nom}
        isExpanded={isExpanded}
        onToggle={toggleExpand}
        stats={stats}
        isComplete={isComplete}
        edition={isEditingNom ? { valeur: editedNom, onChange: setEditedNom, onValider: handleSaveNomCategorie, onAnnuler: handleCancelEditNom } : null}
        titreMenu="Actions sur la catégorie"
        actions={[
          onAddSousCategorie && { label: 'Ajouter une sous-catégorie', icon: Plus, onClick: () => onAddSousCategorie(domaine.id, domaine.nom) },
          onUpdateNomCategorie && { label: 'Renommer pour ce chantier', icon: Pencil, onClick: () => { setEditedNom(domaine.nom); setIsEditingNom(true); } },
          onSupprimerCategorie && { label: 'Supprimer pour ce chantier', icon: Trash2, onClick: () => onSupprimerCategorie(), danger: true },
        ]}
      />

      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
          >
            <CardContent className="pt-0 pb-3">
              {domaine.sousCategories && domaine.sousCategories.length > 0 ? (
                <div className="space-y-3">
                  {domaine.sousCategories.map(sc => (
                    <ControleQualiteSousCategorieItem
                      key={sc.id}
                      sousCategorie={sc}
                      resultatsSousCategorie={resultatsDomaine[sc.id] || {}}
                      chantierId={chantierId}
                      modeleId={modeleId}
                      domaineId={domaine.id}
                      onPointResultatChange={(pointId, res, expl, photos, plans, dateRepPrev, repValidee, soustraitantId) => 
                       onPointResultatChangeForDomaine(sc.id, pointId, res, expl, photos, plans, dateRepPrev, repValidee, soustraitantId)
                      }
                      pointsControleStructure={pointsControleStructure?.[sc.id]?.pointsControle}
                      onAddPointControle={onAddPointControle}
                      onUpdatePointControle={onUpdatePointControle}
                      onDeletePointControle={onDeletePointControle}
                      onUpdateNomCategorie={onUpdateNomCategorie}
                      onSupprimerSousCategorie={() => onSupprimerSousCategorie(sc.id)}
                      documents={documents}
                    />
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500 italic">Aucune sous-catégorie disponible.</p>
              )}
            </CardContent>
          </motion.div>
        )}
      </AnimatePresence>

      {isAddPointModalOpen && (
        <PointControleFormModal
          isOpen={isAddPointModalOpen}
          onClose={() => setIsAddPointModalOpen(false)}
          modeleId={modeleId}
          domaineId={domaine.id}
          sousCategorieId={null}
          onSave={handleSaveNewPoint}
        />
      )}
    </Card>
  );
}