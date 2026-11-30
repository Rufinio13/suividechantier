import React, { useState, useMemo } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { Plus, Search, Edit, Trash2, Building2, Eye, Mail, LayoutGrid, Table as TableIcon } from "lucide-react";
import { EmailsArtisansModal } from "@/components/artisan/EmailsArtisansModal.jsx";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { useSousTraitant } from "@/context/SousTraitantContext.jsx";
import { SousTraitantForm } from "@/components/SoustraitantForm.jsx";
import { useAuth } from "@/hooks/useAuth.jsx";
import { useToast } from "@/components/ui/use-toast";
import { isGerant } from "@/lib/postes";
import { PastilleConformite } from "@/components/attestations/PastilleConformite.jsx";
import { SousTraitantsTable } from "@/components/artisan/SousTraitantsTable.jsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { getEtatAttestations } from "@/lib/attestations";

const CLE_VUE = "sousTraitants.vue";
const lireVue = () => {
  try { return localStorage.getItem(CLE_VUE) === "tableau" ? "tableau" : "cartes"; } catch { return "cartes"; }
};

// Filtre "statut" : à jour / expire bientôt / pas à jour
const correspondStatut = (etat, filtre) => {
  const statuts = [etat.decennale.statut, etat.urssaf.statut];
  if (filtre === "ko") return statuts.includes("ko");
  if (filtre === "bientot") return statuts.includes("bientot") && !statuts.includes("ko");
  if (filtre === "ok") return !statuts.includes("ko");
  return true;
};

export function SousTraitantsList() {
  const { sousTraitants = [], loading, deleteSousTraitant, getConformite, attestations = [] } = useSousTraitant();
  const { profile } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const peutSupprimer = isGerant(profile);

  const handleDelete = async (st) => {
    if (!window.confirm(`Supprimer ${st.nomsocieteST || "cet artisan"} ?\n\nSes marchés, documents, notifications et indisponibilités seront définitivement supprimés. Ses tâches et SAV resteront dans le planning, sans artisan assigné.`)) return;
    try {
      await deleteSousTraitant(st.id);
      toast({ title: "Artisan supprimé ✅" });
    } catch (error) {
      toast({ title: "Suppression impossible", description: error.message, variant: "destructive" });
    }
  };
  const [search, setSearch] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEmailsOpen, setIsEmailsOpen] = useState(false);
  const [vue, setVue] = useState(lireVue);
  const [filtreLot, setFiltreLot] = useState("tous");
  const [filtreStatut, setFiltreStatut] = useState("tous");
  const [masquerInactifs, setMasquerInactifs] = useState(true);

  const changerVue = (v) => {
    setVue(v);
    try { localStorage.setItem(CLE_VUE, v); } catch { /* stockage indisponible */ }
  };

  const ouvrirFiche = (st) => navigate(`/sous-traitants/${st.id}`);

  // Après création : ouvrir la fiche et proposer la création du compte
  const handleArtisanCreated = (artisan) => {
    navigate(`/sous-traitants/${artisan.id}`, { state: { proposerCompte: true } });
  };

  // État décennale / URSSAF détaillé par artisan
  const artisans = useMemo(() => {
    const parArtisan = {};
    for (const a of attestations) (parArtisan[a.soustraitant_id] = parArtisan[a.soustraitant_id] || []).push(a);
    const maintenant = new Date();
    return (sousTraitants ?? []).map((st) => ({ ...st, etat: getEtatAttestations(parArtisan[st.id] || [], st, maintenant) }));
  }, [sousTraitants, attestations]);

  const lotsDisponibles = useMemo(
    () => [...new Set(artisans.flatMap((st) => st.assigned_lots || []))].sort((a, b) => a.localeCompare(b)),
    [artisans]
  );

  // ✅ Filtres + tri alphabétique
  const filtered = useMemo(() => {
    const term = search.toLowerCase();
    return artisans
      .filter(
        st =>
          st.nomsocieteST?.toLowerCase().includes(term) ||
          st.nomST?.toLowerCase().includes(term) ||
          st.PrenomST?.toLowerCase().includes(term) ||
          st.email?.toLowerCase().includes(term) ||
          st.telephone?.toLowerCase().includes(term)
      )
      .filter(st => filtreLot === "tous" || (st.assigned_lots || []).includes(filtreLot))
      .filter(st => correspondStatut(st.etat, filtreStatut))
      .filter(st => !masquerInactifs || st.travaille_actuellement !== false)
      .sort((a, b) => (a.nomsocieteST || "").localeCompare(b.nomsocieteST || "")); // ✅ Tri A-Z
  }, [artisans, search, filtreLot, filtreStatut, masquerInactifs]);

  const compteurs = useMemo(() => ({
    ko: filtered.filter(st => correspondStatut(st.etat, "ko")).length,
    bientot: filtered.filter(st => correspondStatut(st.etat, "bientot")).length,
  }), [filtered]);

  if (loading) {
    return <div className="flex justify-center items-center h-64">Chargement des sous-traitants...</div>;
  }

  return (
    <div className="space-y-6">

      {/* HEADER */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold">Sous-Traitants</h1>
          <p className="text-muted-foreground">Gérez les sous-traitants de votre société</p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <Button variant="outline" onClick={() => setIsEmailsOpen(true)}>
            <Mail className="mr-2 h-4 w-4" />
            Emails des artisans
          </Button>
          <Button onClick={() => setIsModalOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Nouveau sous-traitant
          </Button>
        </div>
      </div>

      {/* RECHERCHE + FILTRES */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:flex-wrap">
        <div className="relative w-full lg:max-w-xs">
          <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Rechercher un sous-traitant..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-8"
          />
        </div>

        <Select value={filtreLot} onValueChange={setFiltreLot}>
          <SelectTrigger className="w-full lg:w-52"><SelectValue placeholder="Lot" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="tous">Tous les lots</SelectItem>
            {lotsDisponibles.map(lot => <SelectItem key={lot} value={lot}>{lot}</SelectItem>)}
          </SelectContent>
        </Select>

        <Select value={filtreStatut} onValueChange={setFiltreStatut}>
          <SelectTrigger className="w-full lg:w-48"><SelectValue placeholder="Statut" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="tous">Tous les statuts</SelectItem>
            <SelectItem value="ok">À jour</SelectItem>
            <SelectItem value="bientot">Expire bientôt</SelectItem>
            <SelectItem value="ko">Pas à jour</SelectItem>
          </SelectContent>
        </Select>

        <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
          <Checkbox checked={masquerInactifs} onCheckedChange={v => setMasquerInactifs(v === true)} />
          Masquer ceux qui ne travaillent plus
        </label>

        <div className="inline-flex rounded-md border p-0.5 lg:ml-auto self-start">
          <Button size="sm" variant={vue === "cartes" ? "secondary" : "ghost"} onClick={() => changerVue("cartes")}>
            <LayoutGrid className="mr-1.5 h-4 w-4" /> Cartes
          </Button>
          <Button size="sm" variant={vue === "tableau" ? "secondary" : "ghost"} onClick={() => changerVue("tableau")}>
            <TableIcon className="mr-1.5 h-4 w-4" /> Tableau
          </Button>
        </div>
      </div>

      {/* COMPTEUR */}
      <p className="text-sm text-muted-foreground">
        {filtered.length} artisan{filtered.length > 1 ? "s" : ""}
        {compteurs.ko > 0 && <> · <span className="text-red-600 font-medium">{compteurs.ko} pas à jour</span></>}
        {compteurs.bientot > 0 && <> · <span className="text-orange-600 font-medium">{compteurs.bientot} expire{compteurs.bientot > 1 ? "nt" : ""} bientôt</span></>}
      </p>

      {/* LISTE */}
      {filtered.length === 0 ? (
        <div className="text-center py-12">
          <Building2 className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
          Aucun sous-traitant trouvé.
        </div>
      ) : vue === "tableau" ? (
        <SousTraitantsTable
          lignes={filtered}
          onOuvrir={ouvrirFiche}
          onSupprimer={handleDelete}
          peutSupprimer={peutSupprimer}
        />
      ) : (
        <motion.div
          className="grid gap-4 md:grid-cols-2 lg:grid-cols-3"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ staggerChildren: 0.05 }}
        >
          {filtered.map(st => {
            const nomComplet = `${st.PrenomST || ""} ${st.nomST || ""}`.trim();
            return (
              <Card key={st.id} onClick={() => ouvrirFiche(st)} className="h-full w-full flex flex-col cursor-pointer hover:shadow-md transition border rounded-2xl overflow-hidden">
                <CardHeader className="pb-3 flex justify-between items-start gap-2">
                  <CardTitle className="text-lg font-bold min-w-0 flex items-center gap-2">
                    <span className="truncate" title={st.nomsocieteST}>{st.nomsocieteST}</span>
                    <PastilleConformite conformite={getConformite(st.id)} />
                  </CardTitle>
                  <div className="flex gap-1 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                    <Button
                      size="icon"
                      variant="ghost"
                      title="Voir son espace"
                      onClick={() => window.open(`/apercu-artisan/${st.id}`, '_blank')}
                    >
                      <Eye className="h-4 w-4" />
                    </Button>
                    <Button size="icon" variant="ghost" title="Modifier" onClick={() => ouvrirFiche(st)}>
                      <Edit className="h-4 w-4" />
                    </Button>
                    {peutSupprimer && (
                      <Button size="icon" variant="ghost" title="Supprimer (gérant)" onClick={() => handleDelete(st)}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    )}
                  </div>
                </CardHeader>

                <CardContent className="flex-grow space-y-2.5 text-sm">
                  {st.travaille_actuellement === false && (
                    <span className="inline-block rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                      Ne travaille plus avec nous
                      {st.date_dernier_chantier && ` · dernier chantier ${st.date_dernier_chantier.split('-').reverse().join('/')}`}
                    </span>
                  )}
                  {nomComplet && (
                    <p className="text-muted-foreground truncate" title={nomComplet}>{nomComplet}</p>
                  )}
                  {st.email && <p className="truncate" title={st.email}>Email : {st.email}</p>}
                  {st.telephone && <p className="truncate" title={st.telephone}>Tél : {st.telephone}</p>}
                  {(st.adresseST || st.ville) && (() => {
                    const adresse = [st.adresseST, `${st.code_postal || ""} ${st.ville || ""}`.trim()].filter(Boolean).join(", ");
                    return <p className="truncate" title={adresse}>Adresse : {adresse}</p>;
                  })()}
                  {st.assigned_lots?.length > 0 && (
                    <p className="break-words">
                      <strong>Lots :</strong> {st.assigned_lots.join(", ")}
                    </p>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </motion.div>
      )}

      <EmailsArtisansModal
        open={isEmailsOpen}
        onClose={() => setIsEmailsOpen(false)}
        sousTraitants={sousTraitants}
      />

      {/* MODAL CRÉATION */}
      {isModalOpen && (
        <SousTraitantForm
          onClose={() => setIsModalOpen(false)}
          onCreated={handleArtisanCreated}
        />
      )}
    </div>
  );
}