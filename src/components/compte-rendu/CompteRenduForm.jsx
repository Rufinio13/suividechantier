// Saisie d'un compte rendu en pleine page (même fonctionnement que l'audit) :
// enregistrement automatique 1 s après la dernière modification, photos, actions Chantier / BE.
import React, { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { useToast } from '@/components/ui/use-toast';
import { ArrowLeft, Cloud, Loader2, Trash2, Download, ListTodo, Camera } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { ImageUploadCR } from '@/components/compte-rendu/ImageUploadCR.jsx';
import { TableauxActions, useActionsLiees, DESTINATIONS_ACTION } from '@/components/audit/ActionsAudit.jsx';
import { useCommentaires } from '@/context/CommentairesContext.jsx';
import { telechargerCompteRenduPdf } from '@/lib/compteRenduPdf';
import { lienCompteRendu } from '@/components/compte-rendu/compteRenduUtils';

const CHAMPS_TEXTE = ['titre', 'description', 'participants', 'observations', 'decisions'];
const dateISO = (d) => { try { return format(parseISO(d), 'yyyy-MM-dd'); } catch { return ''; } };

export function CompteRenduForm({ compteRendu, nomChantier, updateCompteRendu, deleteCompteRendu, onClose }) {
  const { toast } = useToast();
  const { updateCommentaire } = useCommentaires();
  const lien = lienCompteRendu(compteRendu);
  const { lignesDe, notes: notesActions, nbTotal, nbFaites } = useActionsLiees(lien);

  const [valeurs, setValeurs] = useState(() => Object.fromEntries(CHAMPS_TEXTE.map((c) => [c, compteRendu[c] || ''])));
  const [etat, setEtat] = useState('enregistre');
  const timerRef = useRef(null);
  const attenteRef = useRef(null);
  const crRef = useRef(compteRendu);
  crRef.current = compteRendu;

  const enregistrer = async (updates) => {
    setEtat('enregistrement');
    try {
      await updateCompteRendu(crRef.current.id, updates);
      setEtat('enregistre');
    } catch (e) {
      console.error('❌ Enregistrement compte rendu:', e);
      setEtat('erreur');
      toast({ variant: 'destructive', title: 'Compte rendu non enregistré', description: e.message });
    }
  };

  const programmer = (updates) => {
    attenteRef.current = { ...(attenteRef.current || {}), ...updates };
    setEtat('en_attente');
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      const u = attenteRef.current;
      attenteRef.current = null;
      if (u) enregistrer(u);
    }, 1000);
  };

  const viderAttente = async () => {
    clearTimeout(timerRef.current);
    const u = attenteRef.current;
    attenteRef.current = null;
    if (u) await enregistrer(u);
  };

  // Enregistre ce qui reste en attente si on quitte la page
  useEffect(() => () => {
    clearTimeout(timerRef.current);
    if (attenteRef.current) updateCompteRendu(crRef.current.id, attenteRef.current).catch(() => {});
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const majChamp = (champ, v) => {
    setValeurs((p) => ({ ...p, [champ]: v }));
    if (champ === 'titre' && !v.trim()) return; // le titre ne peut pas être vide
    programmer({ [champ]: v });
  };

  // Garde le titre des notes d'actions à jour quand la date change
  const handleDate = async (v) => {
    if (!v) return;
    const ancien = lien.titre;
    await enregistrer({ date: new Date(`${v}T12:00:00`).toISOString() });
    const nouveau = lienCompteRendu({ ...compteRendu, date: `${v}T12:00:00` }).titre;
    notesActions.filter((n) => n.titre === ancien)
      .forEach((n) => updateCommentaire(n.id, { titre: nouveau }).catch((e) => console.error(e)));
  };

  const handlePdf = async () => {
    await viderAttente();
    telechargerCompteRenduPdf({ ...compteRendu, ...valeurs }, nomChantier,
      DESTINATIONS_ACTION.map((d) => ({ titre: d.label, lignes: lignesDe(d.value) })));
  };

  const handleSupprimer = async () => {
    if (!window.confirm('Supprimer définitivement ce compte rendu ?')) return;
    clearTimeout(timerRef.current);
    attenteRef.current = null;
    try {
      await deleteCompteRendu(compteRendu.id);
      toast({ title: 'Compte rendu supprimé' });
      onClose();
    } catch (e) {
      toast({ variant: 'destructive', title: 'Suppression impossible', description: e.message });
    }
  };

  const handleRetour = async () => { await viderAttente(); onClose(); };

  const libelleEtat = {
    enregistre: 'Enregistré', en_attente: 'Modifications en cours…', enregistrement: 'Enregistrement…', erreur: 'Erreur d’enregistrement',
  }[etat];

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button variant="ghost" size="sm" onClick={handleRetour} className="-ml-2"><ArrowLeft className="h-4 w-4 mr-1" />Retour aux comptes rendus</Button>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              {etat === 'enregistrement' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Cloud className={`h-3.5 w-3.5 ${etat === 'erreur' ? 'text-red-500' : ''}`} />}
              <span className={etat === 'erreur' ? 'text-red-600' : ''}>{libelleEtat}</span>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-[160px_1fr]">
            <div className="space-y-1">
              <Label className="text-xs">Date</Label>
              <Input type="date" value={dateISO(compteRendu.date)} onChange={(e) => handleDate(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Objet</Label>
              <Input value={valeurs.titre} onChange={(e) => majChamp('titre', e.target.value)} placeholder="Ex. Réunion de chantier n°3" />
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Participants</Label>
            <Input value={valeurs.participants} onChange={(e) => majChamp('participants', e.target.value)} placeholder="Ex. M. Dupont (client), Dupont Élec, Martin Plomberie" />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-4 space-y-4">
          <div className="space-y-1">
            <Label className="text-sm">Description de la visite</Label>
            <Textarea value={valeurs.description} onChange={(e) => majChamp('description', e.target.value)} rows={3} placeholder="Contexte, déroulé de la visite…" />
          </div>
          <div className="space-y-1">
            <Label className="text-sm">Observations</Label>
            <Textarea value={valeurs.observations} onChange={(e) => majChamp('observations', e.target.value)} rows={5} placeholder="Avancement, points relevés…" />
          </div>
          {/* Ancien champ libre, gardé pour les comptes rendus qui l'utilisent : les décisions se notent maintenant en actions */}
          {compteRendu.decisions && (
            <div className="space-y-1">
              <Label className="text-sm">Décisions (texte libre)</Label>
              <Textarea value={valeurs.decisions} onChange={(e) => majChamp('decisions', e.target.value)} rows={3} />
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <h3 className="text-lg font-semibold flex items-center gap-2"><Camera className="h-5 w-5 text-primary" />Photos</h3>
          <p className="text-xs text-slate-500">Elles apparaissent aussi dans l’onglet Photos du chantier.</p>
        </CardHeader>
        <CardContent>
          <ImageUploadCR chantierId={compteRendu.chantier_id} photos={compteRendu.photos || []}
            onPhotosChange={(photos) => enregistrer({ photos })} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-lg font-semibold flex items-center gap-2"><ListTodo className="h-5 w-5 text-primary" />Décisions et actions</h3>
            {nbTotal > 0 && <span className="text-sm text-slate-600">{nbFaites} / {nbTotal} faite(s)</span>}
          </div>
          <p className="text-xs text-slate-500">Les actions arrivent dans les commentaires du chantier, rubrique « Chantier » ou « BE ». On peut les cocher ici ou dans les commentaires.</p>
        </CardHeader>
        <CardContent>
          <TableauxActions lien={lien} />
        </CardContent>
      </Card>

      <div className="flex flex-wrap justify-between gap-2">
        <Button variant="outline" className="text-red-600 border-red-200 hover:bg-red-50" onClick={handleSupprimer}>
          <Trash2 className="h-4 w-4 mr-1" />Supprimer
        </Button>
        <Button onClick={handlePdf}><Download className="h-4 w-4 mr-1" />Télécharger le PDF</Button>
      </div>
    </div>
  );
}
