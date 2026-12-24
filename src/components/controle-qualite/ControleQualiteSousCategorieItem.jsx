import React, { useState, useCallback, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Card, CardContent } from '@/components/ui/card';
import { EnteteCategorieCQ } from '@/components/controle-qualite/EnteteCategorieCQ.jsx';
import { Button } from '@/components/ui/button';
import { Plus, Trash2, Pencil } from 'lucide-react';
import { PointControleResultatItem } from '@/components/controle-qualite/ControleQualiteListItem.jsx';
import { PointControleFormModal } from '@/components/controle-qualite/PointControleFormModal';

export function ControleQualiteSousCategorieItem({ 
    sousCategorie, 
    resultatsSousCategorie, 
    chantierId, 
    modeleId,
    domaineId,
    onPointResultatChange, 
    pointsControleStructure,
    onAddPointControle,
    onUpdatePointControle,
    onDeletePointControle,
    onUpdateNomCategorie,
    onSupprimerSousCategorie,
    documents = []
}) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isAddPointModalOpen, setIsAddPointModalOpen] = useState(false);
  const [isEditingNom, setIsEditingNom] = useState(false);
  const [editedNom, setEditedNom] = useState(sousCategorie.nom);
  const isAddingRef = useRef(false);

  const pointsControle = pointsControleStructure || sousCategorie.pointsControle || [];

  const stats = useMemo(() => {
    let totalPoints = pointsControle.length;
    let conformes = 0;
    let nonConformes = 0;
    let sansObjet = 0;

    pointsControle.forEach(pc => {
      const resultat = resultatsSousCategorie[pc.id]?.resultat;
      if (resultat === 'C' || resultat === 'Conforme') conformes++;
      if (resultat === 'NC' || resultat === 'Non conforme') nonConformes++;
      if (resultat === 'SO' || resultat === 'Sans Objet') sansObjet++;
    });

    return { totalPoints, conformes, nonConformes, sansObjet };
  }, [pointsControle, resultatsSousCategorie]);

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

  const handleSaveNewPoint = useCallback((pointData) => {
    if (isAddingRef.current) {
      console.log('⚠️ Ajout déjà en cours, ignoré');
      return;
    }
    
    isAddingRef.current = true;
    console.log('🎯 handleSaveNewPoint - Début ajout');
    
    onAddPointControle(modeleId, domaineId, sousCategorie.id, pointData);
    
    setTimeout(() => {
      isAddingRef.current = false;
      setIsAddPointModalOpen(false);
      console.log('✅ handleSaveNewPoint - Ajout terminé');
    }, 500);
  }, [modeleId, domaineId, sousCategorie.id, onAddPointControle]);

  const handleSaveNomSousCategorie = () => {
    if (editedNom.trim() && editedNom !== sousCategorie.nom) {
      onUpdateNomCategorie?.(modeleId, domaineId, sousCategorie.id, editedNom.trim());
    }
    setIsEditingNom(false);
  };

  const handleCancelEditNom = () => {
    setEditedNom(sousCategorie.nom);
    setIsEditingNom(false);
  };

  return (
    <Card className={`shadow-sm ${isComplete ? 'bg-emerald-50/70' : 'bg-slate-50/50'}`}>
      <EnteteCategorieCQ
        niveau="sous-categorie"
        titre={sousCategorie.nom}
        isExpanded={isExpanded}
        onToggle={toggleExpand}
        stats={stats}
        isComplete={isComplete}
        edition={isEditingNom ? { valeur: editedNom, onChange: setEditedNom, onValider: handleSaveNomSousCategorie, onAnnuler: handleCancelEditNom } : null}
        titreMenu="Actions sur la sous-catégorie"
        actions={sousCategorie.isChantierSpecificContainer ? [] : [
          { label: 'Ajouter un point de contrôle', icon: Plus, onClick: handleAddPointClick },
          onUpdateNomCategorie && { label: 'Renommer pour ce chantier', icon: Pencil, onClick: () => { setEditedNom(sousCategorie.nom); setIsEditingNom(true); } },
          onSupprimerSousCategorie && { label: 'Supprimer pour ce chantier', icon: Trash2, onClick: () => onSupprimerSousCategorie(), danger: true },
        ]}
      />

      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.15 }}
          >
            <CardContent className="pt-2 pb-3 px-4 space-y-2">
              {pointsControle.length > 0 ? (
                pointsControle.map(pc => (
                  <PointControleResultatItem 
                    key={pc.id}
                    point={pc}
                    resultatData={resultatsSousCategorie[pc.id]}
                    chantierId={chantierId}
                    modeleId={modeleId}
                    domaineId={domaineId}
                    sousCategorieId={sousCategorie.id}
                    onResultatChange={onPointResultatChange}
                    onUpdatePointControle={onUpdatePointControle}
                    onDeletePointControle={onDeletePointControle}
                    documents={documents}
                  />
                ))
              ) : (
                <p className="text-xs text-slate-500 italic py-2">
                  Aucun point de contrôle disponible.
                </p>
              )}
            </CardContent>
          </motion.div>
        )}
      </AnimatePresence>

      {isAddPointModalOpen && (
        <PointControleFormModal
          isOpen={isAddPointModalOpen}
          onClose={() => {
            if (!isAddingRef.current) {
              setIsAddPointModalOpen(false);
            }
          }}
          modeleId={modeleId}
          domaineId={domaineId}
          sousCategorieId={sousCategorie.id}
          onSave={handleSaveNewPoint}
        />
      )}
    </Card>
  );
}