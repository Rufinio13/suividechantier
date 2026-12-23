// Onglet « Audit » d'un chantier : liste des audits, note moyenne, création et saisie d'un audit.
import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/components/ui/use-toast';
import { Plus, ClipboardCheck, Loader2, ChevronRight, HardHat, ListTodo } from 'lucide-react';
import { format } from 'date-fns';
import { useAuditsChantier } from '@/hooks/useAuditsChantier';
import { useReferentielAudit } from '@/hooks/useReferentielAudit';
import { useMembresAgence, nomMembre } from '@/hooks/useMembresAgence';
import { moyenneAudits, nbPointsGrille } from '@/lib/grilleAudit';
import { AuditForm } from '@/components/audit/AuditForm.jsx';
import { couleurNote, formatNote, formatDateAudit } from '@/components/audit/auditUtils';
import { TableauxActionsAudit } from '@/components/audit/ActionsAudit.jsx';
import { useCommentaires } from '@/context/CommentairesContext.jsx';
import { parseTaches } from '@/components/taches/TachesInline.jsx';

const SANS_CONDUCTEUR = 'aucun';

export function AuditChantierTab({ chantier, auditInitialId = null }) {
  const { toast } = useToast();
  const { audits, loading, error, creerAudit, majAudit, supprimerAudit } = useAuditsChantier(chantier.id);
  const { grille, loading: loadingGrille } = useReferentielAudit();
  const { membres, getMembre } = useMembresAgence();
  const { commentaires } = useCommentaires();
  const [auditOuvertId, setAuditOuvertId] = useState(auditInitialId);
  const [dialogOuvert, setDialogOuvert] = useState(false);
  const [nouvelleDate, setNouvelleDate] = useState('');
  const [nouveauConducteur, setNouveauConducteur] = useState(SANS_CONDUCTEUR);
  const [creation, setCreation] = useState(false);

  const auditsTermines = audits.filter((a) => a.statut === 'termine');
  const moyenne = moyenneAudits(auditsTermines);
  const auditOuvert = audits.find((a) => a.id === auditOuvertId);

  // Actions des audits (notes des commentaires liées à un audit de ce chantier)
  const actionsParAudit = audits
    .map((a) => {
      const lignes = commentaires.filter((c) => c.audit_id === a.id).flatMap((c) => parseTaches(c.texte));
      return { audit: a, nb: lignes.length, faites: lignes.filter((l) => l.checked).length };
    })
    .filter((x) => x.nb > 0);
  const nbActions = actionsParAudit.reduce((n, x) => n + x.nb, 0);
  const nbActionsFaites = actionsParAudit.reduce((n, x) => n + x.faites, 0);
  const conducteurChantier = chantier.conducteur_id ? getMembre(chantier.conducteur_id) : null;

  const ouvrirCreation = () => {
    setNouvelleDate(format(new Date(), 'yyyy-MM-dd'));
    setNouveauConducteur(chantier.conducteur_id || SANS_CONDUCTEUR);
    setDialogOuvert(true);
  };

  const handleCreer = async () => {
    if (nbPointsGrille(grille) === 0) {
      toast({ variant: 'destructive', title: 'Référentiel vide', description: 'Ajoutez des lignes dans Référentiel > Audit.' });
      return;
    }
    setCreation(true);
    try {
      const conducteurId = nouveauConducteur === SANS_CONDUCTEUR ? null : nouveauConducteur;
      const audit = await creerAudit({
        chantier,
        grille,
        dateAudit: nouvelleDate || format(new Date(), 'yyyy-MM-dd'),
        conducteurId,
        conducteurNom: conducteurId ? nomMembre(getMembre(conducteurId)) : null,
      });
      setDialogOuvert(false);
      setAuditOuvertId(audit.id);
    } catch (e) {
      console.error('❌ Création audit:', e);
      toast({ variant: 'destructive', title: 'Création impossible', description: e.message });
    } finally {
      setCreation(false);
    }
  };

  if (auditOuvert) {
    return <AuditForm key={auditOuvert.id} audit={auditOuvert} majAudit={majAudit} supprimerAudit={supprimerAudit} onClose={() => setAuditOuvertId(null)} />;
  }

  return (
    <div className="space-y-4">
      {/* Synthèse */}
      <Card>
        <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center gap-4">
          <div className={`px-5 py-3 rounded-lg border text-center ${couleurNote(moyenne)}`}>
            <p className="text-3xl font-bold leading-none">{formatNote(moyenne)}<span className="text-base font-medium"> / 20</span></p>
            <p className="text-xs mt-1">Note du chantier</p>
          </div>
          <div className="flex-1 text-sm text-slate-600 space-y-1">
            <p>
              Moyenne de {auditsTermines.length} audit(s) terminé(s)
              {audits.length > auditsTermines.length && ` · ${audits.length - auditsTermines.length} en cours`}
            </p>
            <p className="flex items-center gap-1.5">
              <HardHat className="h-4 w-4 text-slate-400" />
              Conducteur de travaux : {conducteurChantier ? <strong>{nomMembre(conducteurChantier)}</strong> : <span className="text-slate-400">non renseigné (bouton Modifier du chantier)</span>}
            </p>
          </div>
          <Button onClick={ouvrirCreation} disabled={loadingGrille}><Plus className="h-4 w-4 mr-1" />Nouvel audit</Button>
        </CardContent>
      </Card>

      {error && (
        <div className="p-3 rounded-md border border-red-200 bg-red-50 text-sm text-red-700">
          Impossible de charger les audits : {error.message}. La migration 20261222_audits_chantier.sql a-t-elle été exécutée ?
        </div>
      )}

      {/* Liste */}
      {loading ? (
        <div className="flex items-center justify-center h-32 text-slate-500"><Loader2 className="h-5 w-5 mr-2 animate-spin" />Chargement des audits…</div>
      ) : audits.length === 0 ? (
        <div className="p-8 rounded-lg border border-dashed text-center text-slate-500">
          <ClipboardCheck className="h-8 w-8 mx-auto mb-2 text-slate-300" />
          Aucun audit sur ce chantier pour le moment.
        </div>
      ) : (
        <div className="space-y-2">
          {audits.map((a) => (
            <button key={a.id} type="button" onClick={() => setAuditOuvertId(a.id)}
              className="w-full text-left p-3 rounded-lg border bg-white hover:border-primary/50 hover:shadow-sm transition flex items-center gap-4">
              <div className={`w-20 flex-shrink-0 px-2 py-1.5 rounded border text-center ${couleurNote(a.note_sur_20)}`}>
                <p className="text-lg font-bold leading-none">{formatNote(a.note_sur_20)}</p>
                <p className="text-[10px]">/ 20</p>
              </div>
              <div className="flex-1 min-w-0 text-sm">
                <p className="font-medium text-slate-800">
                  Audit du {formatDateAudit(a.date_audit)}
                  {a.statut === 'brouillon' && <span className="ml-2 text-xs px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">En cours</span>}
                </p>
                <p className="text-xs text-slate-500 truncate">
                  Par {a.auditeur_nom || '-'} · Conducteur : {a.conducteur_nom || 'non renseigné'} · {a.score ?? 0} / {a.score_max ?? 0} pts
                </p>
              </div>
              <ChevronRight className="h-4 w-4 text-slate-400 flex-shrink-0" />
            </button>
          ))}
        </div>
      )}

      {/* Actions de tous les audits du chantier */}
      {actionsParAudit.length > 0 && (
        <Card>
          <CardContent className="p-4 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-lg font-semibold flex items-center gap-2"><ListTodo className="h-5 w-5 text-primary" />Actions des audits</h3>
              <span className="text-sm text-slate-600">{nbActionsFaites} / {nbActions} faite(s)</span>
            </div>
            {actionsParAudit.map(({ audit: a, nb, faites }) => (
              <div key={a.id} className="rounded-lg border p-3 bg-slate-50/50">
                <button type="button" onClick={() => setAuditOuvertId(a.id)} className="mb-2 flex flex-wrap items-center gap-2 text-sm font-medium text-slate-800 hover:text-primary">
                  Audit du {formatDateAudit(a.date_audit)}
                  <span className={`px-1.5 py-0.5 rounded border text-xs ${couleurNote(a.note_sur_20)}`}>{formatNote(a.note_sur_20)} / 20</span>
                  <span className="text-xs font-normal text-slate-500">{faites} / {nb} faite(s)</span>
                </button>
                <TableauxActionsAudit audit={a} ajoutPossible={false} masquerVides />
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Création */}
      <Dialog open={dialogOuvert} onOpenChange={setDialogOuvert}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Nouvel audit</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1">
              <Label>Date de l’audit</Label>
              <Input type="date" value={nouvelleDate} onChange={(e) => setNouvelleDate(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Conducteur de travaux évalué</Label>
              <Select value={nouveauConducteur} onValueChange={setNouveauConducteur}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={SANS_CONDUCTEUR}>Non renseigné</SelectItem>
                  {membres.map((m) => <SelectItem key={m.id} value={m.id}>{nomMembre(m)}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <p className="text-xs text-slate-500">L’audit utilisera le référentiel actuel ({nbPointsGrille(grille)} points).</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOuvert(false)}>Annuler</Button>
            <Button onClick={handleCreer} disabled={creation}>
              {creation && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}Commencer l’audit
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
