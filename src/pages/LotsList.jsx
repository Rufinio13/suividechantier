import React, { useState, useMemo } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Search, LayoutGrid, Table as TableIcon } from "lucide-react";
import { useLots } from "@/context/LotsContext.jsx";
import { useSousTraitant } from "@/context/SousTraitantContext.jsx";
import { useFournisseur } from "@/context/FournisseurContext.jsx";
import { LotForm } from "@/components/LotForm.jsx";
import { LotCard } from "@/components/LotCard.jsx";
import { LotsTable } from "@/components/LotsTable.jsx";
import { LotDetailDialog } from "@/components/LotDetailDialog.jsx";
import { useToast } from "@/components/ui/use-toast";

const CLE_VUE = "lots.vue";
const lireVue = () => {
  try { return localStorage.getItem(CLE_VUE) === "cartes" ? "cartes" : "tableau"; } catch { return "tableau"; }
};

const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? "s" : ""}`;

export function LotsList() {
  const { lots = [], loading, deleteLot } = useLots();
  const { sousTraitants = [] } = useSousTraitant();
  const { fournisseurs = [] } = useFournisseur();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [editingLot, setEditingLot] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [vue, setVue] = useState(lireVue);
  const [lotOuvertId, setLotOuvertId] = useState(null);

  const changerVue = (v) => {
    setVue(v);
    try { localStorage.setItem(CLE_VUE, v); } catch { /* stockage indisponible */ }
  };

  const openModal = (lot = null) => {
    setEditingLot(lot);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setEditingLot(null);
    setIsModalOpen(false);
  };

  // Lots enrichis des artisans et fournisseurs qui y sont rattachés
  const lotsEnrichis = useMemo(() => {
    const parNom = (a, b) => a.nom.localeCompare(b.nom);
    return (lots ?? []).map((l) => ({
      ...l,
      artisans: (sousTraitants ?? [])
        .filter((st) => (st.assigned_lots || []).includes(l.lot))
        .map((st) => ({
          id: st.id,
          nom: st.nomsocieteST || "Sans nom",
          contact: `${st.PrenomST || ""} ${st.nomST || ""}`.trim(),
          telephone: st.telephone,
          email: st.email,
          inactif: st.travaille_actuellement === false,
        }))
        .sort(parNom),
      fournisseurs: (fournisseurs ?? [])
        .filter((f) => (f.assignedlots || []).includes(l.lot))
        .map((f) => ({
          id: f.id,
          nom: f.nomsocieteF || "Sans nom",
          contact: f.nomcontact,
          telephone: f.telephone,
          email: f.email,
        }))
        .sort(parNom),
    }));
  }, [lots, sousTraitants, fournisseurs]);

  const lotOuvert = useMemo(
    () => lotsEnrichis.find((l) => l.id === lotOuvertId) || null,
    [lotsEnrichis, lotOuvertId]
  );

  const handleDelete = async (lot) => {
    const rattaches = [
      lot.artisans?.length ? pluriel(lot.artisans.length, "artisan") : null,
      lot.fournisseurs?.length ? pluriel(lot.fournisseurs.length, "fournisseur") : null,
    ].filter(Boolean);
    const total = (lot.artisans?.length || 0) + (lot.fournisseurs?.length || 0);
    const message =
      `Supprimer le lot « ${lot.lot} » ?` +
      (total ? `\n\n${rattaches.join(" et ")} y ${total > 1 ? "sont rattachés" : "est rattaché"}.` : "");
    if (!window.confirm(message)) return;
    try {
      await deleteLot(lot.id);
      toast({ title: "Lot supprimé ✅" });
    } catch (error) {
      console.error("Erreur suppression lot:", error);
      toast({ title: "Suppression impossible", description: error.message, variant: "destructive" });
    }
  };

  // ✅ Filtre + tri alphabétique
  const filtered = useMemo(() => {
    const term = search.toLowerCase();
    return lotsEnrichis
      .filter(
        l =>
          l.lot?.toLowerCase().includes(term) ||
          l.description?.toLowerCase().includes(term) ||
          l.nomsociete?.toLowerCase().includes(term)
      )
      .sort((a, b) => (a.lot || "").localeCompare(b.lot || "")); // ✅ Tri A-Z
  }, [lotsEnrichis, search]);

  if (loading) {
    return <div className="h-64 flex items-center justify-center">Chargement des lots…</div>;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
        <h1 className="text-3xl font-bold">Lots</h1>
        <Button onClick={() => openModal()}>
          <Plus className="mr-2 h-4 w-4" /> Nouveau lot
        </Button>
      </div>

      {/* Recherche + vue */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Rechercher un lot..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-8"
          />
        </div>

        <div className="inline-flex rounded-md border p-0.5 sm:ml-auto self-start">
          <Button size="sm" variant={vue === "cartes" ? "secondary" : "ghost"} onClick={() => changerVue("cartes")}>
            <LayoutGrid className="mr-1.5 h-4 w-4" /> Cartes
          </Button>
          <Button size="sm" variant={vue === "tableau" ? "secondary" : "ghost"} onClick={() => changerVue("tableau")}>
            <TableIcon className="mr-1.5 h-4 w-4" /> Tableau
          </Button>
        </div>
      </div>

      {/* Liste */}
      {filtered.length === 0 ? (
        <div className="text-center py-12">Aucun lot trouvé</div>
      ) : vue === "tableau" ? (
        <LotsTable
          lignes={filtered}
          onOuvrir={(l) => setLotOuvertId(l.id)}
          onModifier={openModal}
          onSupprimer={handleDelete}
        />
      ) : (
        <motion.div
          className="grid gap-4 md:grid-cols-2 lg:grid-cols-3"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ staggerChildren: 0.05 }}
        >
          {filtered.map(lot => (
            <LotCard
              key={lot.id}
              lot={lot}
              onOpen={() => setLotOuvertId(lot.id)}
              onEdit={() => openModal(lot)}
              onDelete={() => handleDelete(lot)}
            />
          ))}
        </motion.div>
      )}

      {/* Fiche du lot : sous-traitants et fournisseurs */}
      <LotDetailDialog
        lot={lotOuvert}
        onClose={() => setLotOuvertId(null)}
        onModifier={(l) => { setLotOuvertId(null); openModal(l); }}
        onOuvrirArtisan={(a) => navigate(`/sous-traitants/${a.id}`)}
      />

      {/* Modal Création / Edition */}
      {isModalOpen && (
        <LotForm
          initialData={editingLot}
          onClose={closeModal}
          onSuccess={() => {
            closeModal();
          }}
        />
      )}
    </div>
  );
}
