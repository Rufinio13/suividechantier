// Comptes rendus d'un chantier : même fonctionnement que l'onglet Audit
// (liste + saisie en pleine page avec enregistrement automatique + actions Chantier / BE).
import React, { useMemo, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useChantier } from '@/context/ChantierContext.jsx';
import { useCompteRendu } from '@/context/CompteRenduContext.jsx';
import { useCommentaires } from '@/context/CommentairesContext.jsx';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { useToast } from '@/components/ui/use-toast';
import { ArrowLeft, Plus, Search, FileText, Download, Trash2, FolderOpen, Camera, ListTodo, Loader2, Users } from 'lucide-react';
import { format } from 'date-fns';
import { parseTaches } from '@/components/taches/TachesInline.jsx';
import { TableauxActions, DESTINATIONS_ACTION } from '@/components/audit/ActionsAudit.jsx';
import { MenuActionsCQ } from '@/components/controle-qualite/MenuActionsCQ.jsx';
import { CompteRenduForm } from '@/components/compte-rendu/CompteRenduForm.jsx';
import { formatDateCR, lienCompteRendu } from '@/components/compte-rendu/compteRenduUtils';
import { telechargerCompteRenduPdf } from '@/lib/compteRenduPdf';

export function CompteRendu({ isEmbedded = false, embeddedChantierId = null }) {
  const params = useParams();
  const chantierId = isEmbedded ? embeddedChantierId : params.id;
  const { toast } = useToast();
  const { chantiers } = useChantier();
  const { getComptesRendusByChantier, addCompteRendu, updateCompteRendu, deleteCompteRendu, loading } = useCompteRendu();
  const { commentaires = [] } = useCommentaires();

  const [ouvertId, setOuvertId] = useState(null);
  const [recherche, setRecherche] = useState('');
  const [creation, setCreation] = useState(false);

  const chantier = useMemo(() => chantiers.find((c) => c.id === chantierId), [chantiers, chantierId]);
  const comptesRendus = useMemo(
    () => [...getComptesRendusByChantier(chantierId)].sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0)),
    [chantierId, getComptesRendusByChantier]);

  // Actions de chaque compte rendu (notes des commentaires liées)
  const actionsDe = (crId) => {
    const lignes = commentaires.filter((c) => c.compte_rendu_id === crId).flatMap((c) => parseTaches(c.texte));
    return { total: lignes.length, faites: lignes.filter((l) => l.checked).length };
  };
  const lignesParDestination = (crId) => DESTINATIONS_ACTION.map((d) => ({
    titre: d.label,
    lignes: commentaires.filter((c) => c.compte_rendu_id === crId && (c.categorie || 'journal') === d.value).flatMap((c) => parseTaches(c.texte)),
  }));

  const filtres = comptesRendus.filter((cr) => {
    const q = recherche.trim().toLowerCase();
    return !q || [cr.titre, cr.description, cr.participants, cr.observations].some((t) => t?.toLowerCase().includes(q));
  });
  const avecActions = comptesRendus.map((cr) => ({ cr, ...actionsDe(cr.id) })).filter((x) => x.total > 0);
  const totalActions = avecActions.reduce((n, x) => n + x.total, 0);
  const totalFaites = avecActions.reduce((n, x) => n + x.faites, 0);

  const handleNouveau = async () => {
    setCreation(true);
    try {
      const { data } = await addCompteRendu(chantierId, {
        titre: `Compte rendu du ${format(new Date(), 'dd/MM/yyyy')}`,
        description: '', participants: '', observations: '', decisions: '', photos: [],
      });
      setOuvertId(data.id);
    } catch (e) {
      console.error('❌ Création compte rendu:', e);
      toast({ variant: 'destructive', title: 'Création impossible', description: e.message });
    } finally {
      setCreation(false);
    }
  };

  const handleSupprimer = async (cr) => {
    if (!window.confirm(`Supprimer le compte rendu « ${cr.titre} » ?`)) return;
    try {
      await deleteCompteRendu(cr.id);
      toast({ title: 'Compte rendu supprimé' });
    } catch (e) {
      toast({ variant: 'destructive', title: 'Suppression impossible', description: e.message });
    }
  };

  if (loading && !isEmbedded) return <div className="flex justify-center items-center h-64">Chargement...</div>;

  if (!chantier && !isEmbedded) {
    return (
      <div className="text-center py-10">
        <h2 className="text-2xl font-bold">Chantier non trouvé</h2>
        <Button asChild className="mt-4"><Link to="/chantiers"><ArrowLeft className="mr-2 h-4 w-4" />Retour</Link></Button>
      </div>
    );
  }

  const entete = !isEmbedded && (
    <div>
      <Button variant="outline" size="sm" asChild className="mb-2">
        <Link to={`/chantiers/${chantierId}`}><ArrowLeft className="mr-2 h-4 w-4" />Retour au chantier</Link>
      </Button>
      <h1 className="text-3xl font-bold">Comptes rendus</h1>
      <p className="text-muted-foreground">{chantier?.nomchantier}</p>
    </div>
  );

  const ouvert = comptesRendus.find((cr) => cr.id === ouvertId);
  if (ouvert) {
    return (
      <div className="space-y-4">
        {entete}
        <CompteRenduForm key={ouvert.id} compteRendu={ouvert} nomChantier={chantier?.nomchantier}
          updateCompteRendu={updateCompteRendu} deleteCompteRendu={deleteCompteRendu} onClose={() => setOuvertId(null)} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {entete}

      {/* Synthèse */}
      <Card>
        <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="px-5 py-3 rounded-lg border bg-slate-50 text-center">
            <p className="text-3xl font-bold leading-none">{comptesRendus.length}</p>
            <p className="text-xs mt-1 text-slate-600">compte(s) rendu(s)</p>
          </div>
          <div className="flex-1 text-sm text-slate-600">
            {totalActions > 0
              ? <p className="flex items-center gap-1.5"><ListTodo className="h-4 w-4 text-slate-400" />Actions : <strong>{totalFaites} / {totalActions}</strong> faite(s)</p>
              : <p>Les décisions notées en actions arrivent dans les commentaires du chantier (Chantier ou BE).</p>}
            {comptesRendus[0] && <p>Dernier compte rendu le {formatDateCR(comptesRendus[0].date)}</p>}
          </div>
          <Button onClick={handleNouveau} disabled={creation}>
            {creation ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Plus className="h-4 w-4 mr-1" />}Nouveau compte rendu
          </Button>
        </CardContent>
      </Card>

      {comptesRendus.length > 3 && (
        <div className="relative max-w-md">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Rechercher un compte rendu…" value={recherche} onChange={(e) => setRecherche(e.target.value)} className="pl-8" />
        </div>
      )}

      {/* Liste */}
      {filtres.length === 0 ? (
        <div className="p-8 rounded-lg border border-dashed text-center text-slate-500">
          <FileText className="h-8 w-8 mx-auto mb-2 text-slate-300" />
          {recherche ? 'Aucun compte rendu ne correspond à votre recherche.' : 'Aucun compte rendu sur ce chantier pour le moment.'}
        </div>
      ) : (
        <div className="space-y-2">
          {filtres.map((cr) => {
            const act = actionsDe(cr.id);
            return (
              <div key={cr.id} className="flex items-center gap-2 p-3 rounded-lg border bg-white hover:border-primary/50 hover:shadow-sm transition">
                <button type="button" onClick={() => setOuvertId(cr.id)} className="flex-1 min-w-0 flex items-center gap-3 text-left">
                  <div className="w-14 flex-shrink-0 px-1 py-1.5 rounded border bg-slate-50 text-center">
                    <p className="text-sm font-bold leading-none">{formatDateCR(cr.date).slice(0, 5)}</p>
                    <p className="text-[10px] text-slate-500">{formatDateCR(cr.date).slice(6)}</p>
                  </div>
                  <div className="min-w-0 text-sm">
                    <p className="font-medium text-slate-800 leading-snug break-words">{cr.titre}</p>
                    <p className="text-xs text-slate-500 flex flex-wrap gap-x-3">
                      {cr.participants && <span className="inline-flex items-center gap-1"><Users className="h-3 w-3" />{cr.participants.length > 40 ? `${cr.participants.slice(0, 40)}…` : cr.participants}</span>}
                      {cr.photos?.length > 0 && <span className="inline-flex items-center gap-1"><Camera className="h-3 w-3" />{cr.photos.length}</span>}
                      {act.total > 0 && <span className="inline-flex items-center gap-1"><ListTodo className="h-3 w-3" />{act.faites} / {act.total}</span>}
                    </p>
                  </div>
                </button>
                <MenuActionsCQ titre="Actions sur le compte rendu" actions={[
                  { label: 'Ouvrir', icon: FolderOpen, onClick: () => setOuvertId(cr.id) },
                  { label: 'Télécharger le PDF', icon: Download, onClick: () => telechargerCompteRenduPdf(cr, chantier?.nomchantier, lignesParDestination(cr.id)) },
                  { label: 'Supprimer', icon: Trash2, onClick: () => handleSupprimer(cr), danger: true },
                ]} />
              </div>
            );
          })}
        </div>
      )}

      {/* Actions de tous les comptes rendus */}
      {avecActions.length > 0 && (
        <Card>
          <CardContent className="p-4 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-lg font-semibold flex items-center gap-2"><ListTodo className="h-5 w-5 text-primary" />Actions des comptes rendus</h3>
              <span className="text-sm text-slate-600">{totalFaites} / {totalActions} faite(s)</span>
            </div>
            {avecActions.map(({ cr, total, faites }) => (
              <div key={cr.id} className="rounded-lg border p-3 bg-slate-50/50">
                <button type="button" onClick={() => setOuvertId(cr.id)} className="mb-2 flex flex-wrap items-center gap-2 text-sm font-medium text-slate-800 hover:text-primary text-left">
                  {cr.titre}
                  <span className="text-xs font-normal text-slate-500">{formatDateCR(cr.date)} · {faites} / {total} faite(s)</span>
                </button>
                <TableauxActions lien={lienCompteRendu(cr)} ajoutPossible={false} masquerVides />
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
