// Saisie d'un audit : une note (Bon / Moyen / Mauvais / S.O.) et une observation par point.
// Enregistrement automatique 1 s après la dernière modification.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/components/ui/use-toast';
import { ArrowLeft, CheckCircle2, Loader2, MessageSquarePlus, RotateCcw, Trash2, Cloud, ListPlus, Camera } from 'lucide-react';
import { NOTES_AUDIT, calculerScoreAudit } from '@/lib/grilleAudit';
import { useMembresAgence, nomMembre } from '@/hooks/useMembresAgence';
import { couleurNote, formatNote, STYLES_NOTE_POINT } from '@/components/audit/auditUtils';
import { ActionsAudit, useActionsAudit, titreNoteActions, DESTINATIONS_ACTION } from '@/components/audit/ActionsAudit.jsx';
import { useCommentaires } from '@/context/CommentairesContext.jsx';
import { ImageUploadCQ } from '@/components/controle-qualite/ImageUploadCQ';
import { StorageImage } from '@/components/StorageImage.jsx';
import { openStorageFile } from '@/lib/storage';

const SANS_CONDUCTEUR = 'aucun';

export function AuditForm({ audit, majAudit, supprimerAudit, onClose }) {
  const { toast } = useToast();
  const { membres, getMembre } = useMembresAgence();
  const { toutes: actions, ajouterAction, notes: notesActions } = useActionsAudit(audit);
  const [choixActionPour, setChoixActionPour] = useState(null); // point dont on choisit la destination de l'action
  const { updateCommentaire } = useCommentaires();
  const [resultats, setResultats] = useState(audit.resultats || {});
  const [commentaire, setCommentaire] = useState(audit.commentaire_general || '');
  const [obsOuvertes, setObsOuvertes] = useState(() =>
    Object.fromEntries(Object.entries(audit.resultats || {}).filter(([, r]) => r?.observation).map(([id]) => [id, true])));
  const [photosOuvertes, setPhotosOuvertes] = useState({});
  const [etat, setEtat] = useState('enregistre'); // enregistre | en_attente | enregistrement | erreur
  const timerRef = useRef(null);
  const auditRef = useRef(audit);
  const enAttenteRef = useRef(null);
  auditRef.current = audit;

  const termine = audit.statut === 'termine';
  const grille = audit.grille || [];
  const scores = useMemo(() => calculerScoreAudit(grille, resultats), [grille, resultats]);

  // ===== Enregistrement automatique =====
  const enregistrer = async (updates) => {
    setEtat('enregistrement');
    try {
      await majAudit(auditRef.current, updates);
      setEtat('enregistre');
    } catch (e) {
      console.error('❌ Enregistrement audit:', e);
      setEtat('erreur');
      toast({ variant: 'destructive', title: 'Audit non enregistré', description: e.message });
    }
  };

  const programmer = (updates) => {
    enAttenteRef.current = { ...(enAttenteRef.current || {}), ...updates };
    setEtat('en_attente');
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      const u = enAttenteRef.current;
      enAttenteRef.current = null;
      if (u) enregistrer(u);
    }, 1000);
  };

  // Enregistre ce qui reste en attente si on quitte l'audit
  const viderAttente = async () => {
    clearTimeout(timerRef.current);
    const u = enAttenteRef.current;
    enAttenteRef.current = null;
    if (u) await enregistrer(u);
  };
  useEffect(() => () => {
    clearTimeout(timerRef.current);
    if (enAttenteRef.current) majAudit(auditRef.current, enAttenteRef.current).catch(() => {});
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Les photos restent modifiables même sur un audit terminé (elles ne changent pas la note)
  const majPoint = (pointId, champ, valeur) => {
    if (termine && champ !== 'photos') return;
    setResultats((prev) => {
      const actuel = prev[pointId] || {};
      const suivant = { ...prev, [pointId]: { ...actuel, [champ]: valeur } };
      const p = suivant[pointId];
      if (!p.note && !p.observation && !(p.photos || []).length) delete suivant[pointId];
      programmer({ resultats: suivant });
      return suivant;
    });
  };

  const choisirNote = (pointId, note) => majPoint(pointId, 'note', resultats[pointId]?.note === note ? undefined : note);

  const handleCommentaire = (v) => { setCommentaire(v); programmer({ commentaire_general: v }); };

  // Change la date et garde le titre de la note d'actions du journal à jour
  const handleDate = async (v) => {
    if (!v) return;
    await enregistrer({ date_audit: v });
    notesActions
      .filter((n) => n.titre === titreNoteActions(audit))
      .forEach((n) => updateCommentaire(n.id, { titre: titreNoteActions({ ...audit, date_audit: v }) }).catch((e) => console.error(e)));
  };

  const handleConducteur = (v) => {
    const id = v === SANS_CONDUCTEUR ? null : v;
    enregistrer({ conducteur_id: id, conducteur_nom: id ? nomMembre(getMembre(id)) : null });
  };

  // ===== Statut =====
  const handleTerminer = async () => {
    if (scores.nbNonRenseignes > 0 && !window.confirm(
      `${scores.nbNonRenseignes} point(s) ne sont pas renseignés : ils comptent comme « Mauvais ». Terminer quand même l'audit ?`)) return;
    await viderAttente();
    await enregistrer({ statut: 'termine', resultats, commentaire_general: commentaire });
    toast({ title: 'Audit terminé ✅', description: `Résultat : ${formatNote(scores.pourcentage)}` });
  };

  // Crée une action à partir d'un point (thème + observation, ou libellé du point)
  const handleCreerAction = async (point, categorie) => {
    setChoixActionPour(null);
    const obs = resultats[point.id]?.observation?.trim();
    const texte = [point.theme, obs || point.libelle].filter(Boolean).join(' : ');
    if (actions.some((a) => a.texte === texte) && !window.confirm('Une action identique existe déjà. L’ajouter quand même ?')) return;
    try {
      await ajouterAction({ texte, importance: resultats[point.id]?.note === 'mauvais' ? 'haute' : 'normale', qui: audit.conducteur_nom || null }, categorie);
      toast({ title: `Action ajoutée (${DESTINATIONS_ACTION.find((d) => d.value === categorie)?.label})`, description: texte });
    } catch (e) {
      console.error('❌ Création action audit:', e);
      toast({ variant: 'destructive', title: 'Action non créée', description: e.message });
    }
  };

  const handleRouvrir = () => enregistrer({ statut: 'brouillon' });

  const handleSupprimer = async () => {
    if (!window.confirm('Supprimer définitivement cet audit ?')) return;
    clearTimeout(timerRef.current);
    enAttenteRef.current = null;
    try {
      await supprimerAudit(audit.id);
      toast({ title: 'Audit supprimé' });
      onClose();
    } catch (e) {
      toast({ variant: 'destructive', title: 'Suppression impossible', description: e.message });
    }
  };

  const handleRetour = async () => { await viderAttente(); onClose(); };

  const libelleEtat = {
    enregistre: 'Enregistré',
    en_attente: 'Modifications en cours…',
    enregistrement: 'Enregistrement…',
    erreur: 'Erreur d’enregistrement',
  }[etat];

  let numero = 0;

  return (
    <div className="space-y-4">
      {/* En-tête */}
      <Card>
        <CardContent className="p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button variant="ghost" size="sm" onClick={handleRetour} className="-ml-2"><ArrowLeft className="h-4 w-4 mr-1" />Retour aux audits</Button>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              {etat === 'enregistrement' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Cloud className={`h-3.5 w-3.5 ${etat === 'erreur' ? 'text-red-500' : ''}`} />}
              <span className={etat === 'erreur' ? 'text-red-600' : ''}>{libelleEtat}</span>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 items-end">
            <div className="space-y-1">
              <Label className="text-xs">Date de l’audit</Label>
              <Input type="date" value={audit.date_audit || ''} onChange={(e) => handleDate(e.target.value)} disabled={termine} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Conducteur de travaux évalué</Label>
              <Select value={audit.conducteur_id || SANS_CONDUCTEUR} onValueChange={handleConducteur} disabled={termine}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={SANS_CONDUCTEUR}>Non renseigné</SelectItem>
                  {audit.conducteur_id && !membres.some((m) => m.id === audit.conducteur_id) && (
                    <SelectItem value={audit.conducteur_id}>{audit.conducteur_nom || 'Ancien membre'}</SelectItem>
                  )}
                  {membres.map((m) => <SelectItem key={m.id} value={m.id}>{nomMembre(m)}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="text-sm text-slate-600">
              <p className="text-xs text-slate-500">Audité par</p>
              <p className="font-medium">{audit.auditeur_nom || '-'}</p>
            </div>
            <div className="flex items-center gap-3 lg:justify-end">
              <div className={`px-4 py-2 rounded-lg border text-center ${couleurNote(scores.pourcentage)}`}>
                <p className="text-2xl font-bold leading-none">{formatNote(scores.pourcentage)}</p>
                <p className="text-[11px] mt-1">{scores.score} / {scores.scoreMax} pts</p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 text-xs">
            {grille.map((s, i) => (
              <span key={s.id} className="px-2 py-1 rounded border bg-slate-50 text-slate-700">
                {String.fromCharCode(65 + i)}. {s.titre} : <strong>{scores.sections[s.id]?.points ?? 0} / {scores.sections[s.id]?.max ?? 0}</strong>
              </span>
            ))}
            {scores.nbNonRenseignes > 0 && !termine && (
              <span className="px-2 py-1 rounded border border-amber-200 bg-amber-50 text-amber-800">{scores.nbNonRenseignes} point(s) à renseigner</span>
            )}
          </div>

          {termine && (
            <div className="flex items-center gap-2 p-2 rounded-md bg-green-50 border border-green-200 text-sm text-green-800">
              <CheckCircle2 className="h-4 w-4" />Audit terminé. Rouvrez-le pour le modifier.
            </div>
          )}
        </CardContent>
      </Card>

      {/* Grille */}
      {grille.map((section, sIdx) => (
        <Card key={section.id}>
          <CardHeader className="pb-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-lg font-semibold">
                <span className="text-primary">{String.fromCharCode(65 + sIdx)}.</span> {section.titre}
                {(section.contexte || section.duree) && (
                  <span className="ml-2 text-sm font-normal text-slate-500">{[section.contexte, section.duree].filter(Boolean).join(', ')}</span>
                )}
              </h3>
              <span className="text-sm text-slate-600">{scores.sections[section.id]?.points ?? 0} / {scores.sections[section.id]?.max ?? 0} pts</span>
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            {(section.points || []).map((point) => {
              numero += 1;
              const res = resultats[point.id] || {};
              const obsVisible = obsOuvertes[point.id] || !!res.observation;
              const photosPoint = res.photos || [];
              const photosVisibles = photosOuvertes[point.id];
              return (
                <div key={point.id} className="p-3 rounded-md border bg-slate-50">
                  <div className="flex flex-col md:flex-row md:items-center gap-2">
                    <p className="flex-1 text-sm min-w-0">
                      <span className="text-slate-500 mr-1">{numero}.</span>
                      {point.theme && <span className="font-semibold text-slate-800">{point.theme} : </span>}
                      <span className="text-slate-700">{point.libelle}</span>
                    </p>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      {NOTES_AUDIT.map((n) => (
                        <Button key={n.value} type="button" size="sm" variant="outline" disabled={termine}
                          onClick={() => choisirNote(point.id, n.value)}
                          className={`min-w-[64px] ${res.note === n.value ? STYLES_NOTE_POINT[n.value] : 'text-slate-700'}`}>
                          {n.label}
                        </Button>
                      ))}
                      <Button type="button" size="icon" variant="ghost" className={`h-8 w-8 ${choixActionPour === point.id ? 'text-primary bg-white' : 'text-slate-400'} hover:text-primary`}
                        title="Créer une action à partir de ce point" onClick={() => setChoixActionPour((p) => (p === point.id ? null : point.id))}>
                        <ListPlus className="h-4 w-4" />
                      </Button>
                      <Button type="button" size="icon" variant="ghost" className={`relative h-8 w-8 ${photosPoint.length ? 'text-blue-600' : 'text-slate-400'}`}
                        title={photosPoint.length ? `${photosPoint.length} photo(s)` : 'Ajouter des photos'} onClick={() => setPhotosOuvertes((o) => ({ ...o, [point.id]: !photosVisibles }))}>
                        <Camera className="h-4 w-4" />
                        {photosPoint.length > 0 && (
                          <span className="absolute -top-1 -right-1 min-w-[15px] h-[15px] px-0.5 rounded-full bg-blue-600 text-white text-[9px] leading-[15px] text-center">{photosPoint.length}</span>
                        )}
                      </Button>
                      <Button type="button" size="icon" variant="ghost" className={`h-8 w-8 ${res.observation ? 'text-blue-600' : 'text-slate-400'}`}
                        title="Observation" onClick={() => setObsOuvertes((o) => ({ ...o, [point.id]: !obsVisible }))}>
                        <MessageSquarePlus className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  {choixActionPour === point.id && (
                    <div className="mt-2 flex flex-wrap items-center gap-2 p-2 rounded-md bg-white border text-sm">
                      <span className="text-slate-600">Créer une action pour :</span>
                      {DESTINATIONS_ACTION.map(({ value, label, icon: Icon }) => (
                        <Button key={value} type="button" size="sm" variant="outline" onClick={() => handleCreerAction(point, value)}>
                          <Icon className="h-4 w-4 mr-1" />{label}
                        </Button>
                      ))}
                      <Button type="button" size="sm" variant="ghost" onClick={() => setChoixActionPour(null)}>Annuler</Button>
                    </div>
                  )}
                  {!photosVisibles && photosPoint.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {photosPoint.map((ph, i) => (
                        <StorageImage key={ph.url || i} src={ph.url} alt={ph.nom || `Photo ${i + 1}`}
                          className="h-14 w-14 object-cover rounded border cursor-pointer hover:opacity-80" onClick={() => openStorageFile(ph.url)} />
                      ))}
                    </div>
                  )}
                  {photosVisibles && (
                    <div className="mt-2 p-2 rounded-md bg-white border">
                      <ImageUploadCQ images={photosPoint} chantierId={audit.chantier_id} onImagesChange={(v) => majPoint(point.id, 'photos', v)} />
                      <p className="text-[11px] text-slate-500 mt-2">Ces photos apparaissent aussi dans l’onglet Photos du chantier.</p>
                    </div>
                  )}
                  {obsVisible && (
                    <Textarea value={res.observation || ''} onChange={(e) => majPoint(point.id, 'observation', e.target.value)}
                      placeholder="Observation…" rows={2} className="mt-2 text-sm bg-white" disabled={termine} />
                  )}
                </div>
              );
            })}
          </CardContent>
        </Card>
      ))}

      <ActionsAudit audit={audit} />

      {/* Commentaire et statut */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="space-y-1">
            <Label className="text-sm">Commentaire général / pistes d’amélioration pour le conducteur</Label>
            <Textarea value={commentaire} onChange={(e) => handleCommentaire(e.target.value)} rows={4} disabled={termine}
              placeholder="Points forts, axes d’amélioration…" />
          </div>
          <div className="flex flex-wrap justify-between gap-2">
            <Button variant="outline" className="text-red-600 border-red-200 hover:bg-red-50" onClick={handleSupprimer}>
              <Trash2 className="h-4 w-4 mr-1" />Supprimer l’audit
            </Button>
            {termine ? (
              <Button variant="outline" onClick={handleRouvrir}><RotateCcw className="h-4 w-4 mr-1" />Rouvrir l’audit</Button>
            ) : (
              <Button onClick={handleTerminer}><CheckCircle2 className="h-4 w-4 mr-1" />Terminer l’audit</Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
