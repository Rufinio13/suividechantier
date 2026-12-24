// Édition du référentiel d'audit : sections et lignes (points à contrôler).
// Les modifications sont faites sur un brouillon local, puis enregistrées d'un coup.
import React, { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { useToast } from '@/components/ui/use-toast';
import { Plus, Trash2, ArrowUp, ArrowDown, Save, RotateCcw, Loader2, Info } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { fr } from 'date-fns/locale';
import { useReferentielAudit } from '@/hooks/useReferentielAudit';
import { GRILLE_AUDIT_DEFAUT, NOTES_AUDIT, POINTS_MAX_PAR_POINT, nouvelIdAudit, nbPointsGrille } from '@/lib/grilleAudit';

const copie = (g) => JSON.parse(JSON.stringify(g));

const deplacer = (liste, index, sens) => {
  const cible = index + sens;
  if (cible < 0 || cible >= liste.length) return liste;
  const res = [...liste];
  [res[index], res[cible]] = [res[cible], res[index]];
  return res;
};

export function ReferentielAuditEditor() {
  const { grille, estEnregistre, updatedAt, loading, error, enregistrer } = useReferentielAudit();
  const { toast } = useToast();
  const [brouillon, setBrouillon] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => { setBrouillon(copie(grille)); }, [grille]);

  const modifie = useMemo(() => JSON.stringify(brouillon) !== JSON.stringify(grille), [brouillon, grille]);
  const nbPoints = nbPointsGrille(brouillon);

  // ===== Sections =====
  const majSection = (sIdx, champ, valeur) =>
    setBrouillon((g) => g.map((s, i) => (i === sIdx ? { ...s, [champ]: valeur } : s)));

  const ajouterSection = () =>
    setBrouillon((g) => [...g, { id: nouvelIdAudit('sec'), titre: '', contexte: '', duree: '', points: [] }]);

  const supprimerSection = (sIdx) => {
    const s = brouillon[sIdx];
    const nb = (s.points || []).length;
    if (nb > 0 && !window.confirm(`Supprimer la section « ${s.titre || 'sans titre'} » et ses ${nb} ligne(s) ?`)) return;
    setBrouillon((g) => g.filter((_, i) => i !== sIdx));
  };

  const deplacerSection = (sIdx, sens) => setBrouillon((g) => deplacer(g, sIdx, sens));

  // ===== Lignes =====
  const majPoints = (sIdx, fn) =>
    setBrouillon((g) => g.map((s, i) => (i === sIdx ? { ...s, points: fn(s.points || []) } : s)));

  const ajouterLigne = (sIdx) => majPoints(sIdx, (pts) => [...pts, { id: nouvelIdAudit('pt'), theme: '', libelle: '' }]);
  const majLigne = (sIdx, pIdx, champ, valeur) =>
    majPoints(sIdx, (pts) => pts.map((p, i) => (i === pIdx ? { ...p, [champ]: valeur } : p)));
  const supprimerLigne = (sIdx, pIdx) => majPoints(sIdx, (pts) => pts.filter((_, i) => i !== pIdx));
  const deplacerLigne = (sIdx, pIdx, sens) => majPoints(sIdx, (pts) => deplacer(pts, pIdx, sens));

  // ===== Enregistrement =====
  const handleEnregistrer = async () => {
    const sansTitre = brouillon.findIndex((s) => !s.titre?.trim());
    if (sansTitre !== -1) {
      toast({ variant: 'destructive', title: 'Section sans titre', description: `Donnez un titre à la section n°${sansTitre + 1}.` });
      return;
    }
    const ligneVide = brouillon.some((s) => (s.points || []).some((p) => !p.theme?.trim() && !p.libelle?.trim()));
    if (ligneVide) {
      toast({ variant: 'destructive', title: 'Ligne vide', description: 'Remplissez ou supprimez les lignes vides avant d’enregistrer.' });
      return;
    }
    if (nbPointsGrille(brouillon) === 0) {
      toast({ variant: 'destructive', title: 'Référentiel vide', description: 'Ajoutez au moins une ligne à contrôler.' });
      return;
    }
    const propre = brouillon.map((s) => ({
      ...s,
      titre: s.titre.trim(),
      contexte: s.contexte?.trim() || '',
      duree: s.duree?.trim() || '',
      points: (s.points || []).map((p) => ({ ...p, theme: p.theme?.trim() || '', libelle: p.libelle?.trim() || '' })),
    }));
    setSaving(true);
    try {
      await enregistrer(propre);
      toast({ title: 'Référentiel audit enregistré ✅', description: 'Il s’appliquera aux prochains audits.' });
    } catch (e) {
      console.error('❌ Enregistrement référentiel audit:', e);
      toast({ variant: 'destructive', title: 'Erreur', description: e.message || 'Enregistrement impossible.' });
    } finally {
      setSaving(false);
    }
  };

  const handleAnnuler = () => setBrouillon(copie(grille));

  const handleGrilleDefaut = () => {
    if (!window.confirm('Remplacer le brouillon par la grille EVAbois 004C d’origine ? (rien n’est enregistré tant que vous ne cliquez pas sur Enregistrer)')) return;
    setBrouillon(copie(GRILLE_AUDIT_DEFAUT));
  };

  if (loading) {
    return <div className="flex items-center justify-center h-40 text-slate-500"><Loader2 className="h-5 w-5 mr-2 animate-spin" />Chargement du référentiel…</div>;
  }

  let numero = 0;

  return (
    <div className="space-y-4">
      {error && (
        <div className="p-3 rounded-md border border-red-200 bg-red-50 text-sm text-red-700">
          Impossible de charger le référentiel : {error.message}. La migration 20261222_audits_chantier.sql a-t-elle été exécutée ?
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="text-sm text-slate-600">
          <p>
            <span className="font-medium text-slate-800">{nbPoints} ligne(s)</span> · note maximale {nbPoints * POINTS_MAX_PAR_POINT} points
            ({NOTES_AUDIT.filter((n) => n.points != null).map((n) => `${n.label} = ${n.points}`).join(', ')}, un S.O. est retiré du maximum)
          </p>
          <p className="text-xs text-slate-500">
            {estEnregistre && updatedAt
              ? `Dernière modification le ${format(parseISO(updatedAt), 'dd/MM/yyyy à HH:mm', { locale: fr })}`
              : 'Grille EVAbois 004C par défaut : pas encore enregistrée pour votre société.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={handleGrilleDefaut}><RotateCcw className="h-4 w-4 mr-1" />Grille d’origine</Button>
          {modifie && <Button variant="outline" size="sm" onClick={handleAnnuler}>Annuler</Button>}
          <Button size="sm" onClick={handleEnregistrer} disabled={saving || (!modifie && estEnregistre)}>
            {saving ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Save className="h-4 w-4 mr-1" />}
            Enregistrer
          </Button>
        </div>
      </div>

      <div className="flex items-start gap-2 p-3 rounded-md bg-blue-50 border border-blue-200 text-xs text-blue-800">
        <Info className="h-4 w-4 mt-0.5 flex-shrink-0" />
        <p>Les modifications s’appliquent aux prochains audits. Les audits déjà réalisés gardent la grille avec laquelle ils ont été faits.</p>
      </div>

      {brouillon.map((section, sIdx) => {
        const pts = section.points || [];
        return (
          <Card key={section.id}>
            <CardHeader className="pb-3">
              <div className="flex flex-col lg:flex-row lg:items-center gap-2">
                <span className="text-lg font-bold text-primary w-8 flex-shrink-0">{String.fromCharCode(65 + sIdx)}.</span>
                <Input value={section.titre} onChange={(e) => majSection(sIdx, 'titre', e.target.value)} placeholder="Titre de la section" className="font-semibold lg:flex-1" />
                <Input value={section.contexte || ''} onChange={(e) => majSection(sIdx, 'contexte', e.target.value)} placeholder="Lieu (ex. sur chantier)" className="lg:w-56" />
                <Input value={section.duree || ''} onChange={(e) => majSection(sIdx, 'duree', e.target.value)} placeholder="Durée" className="lg:w-24" />
                <div className="flex items-center gap-1 flex-shrink-0">
                  <span className="text-xs text-slate-500 mr-2 whitespace-nowrap">/ {pts.length * POINTS_MAX_PAR_POINT} pts</span>
                  <Button variant="ghost" size="icon" className="h-8 w-8" disabled={sIdx === 0} onClick={() => deplacerSection(sIdx, -1)} title="Monter la section"><ArrowUp className="h-4 w-4" /></Button>
                  <Button variant="ghost" size="icon" className="h-8 w-8" disabled={sIdx === brouillon.length - 1} onClick={() => deplacerSection(sIdx, 1)} title="Descendre la section"><ArrowDown className="h-4 w-4" /></Button>
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-red-500 hover:text-red-700" onClick={() => supprimerSection(sIdx)} title="Supprimer la section"><Trash2 className="h-4 w-4" /></Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              {pts.length === 0 && <p className="text-sm text-slate-400 italic">Aucune ligne dans cette section.</p>}
              {pts.map((point, pIdx) => {
                numero += 1;
                return (
                  <div key={point.id} className="flex flex-col sm:flex-row sm:items-center gap-2 p-2 rounded-md border bg-slate-50">
                    <span className="text-sm font-medium text-slate-500 w-7 flex-shrink-0">{numero}.</span>
                    <Input value={point.theme || ''} onChange={(e) => majLigne(sIdx, pIdx, 'theme', e.target.value)} placeholder="Thème (ex. Plans)" className="sm:w-56 bg-white" />
                    <Input value={point.libelle || ''} onChange={(e) => majLigne(sIdx, pIdx, 'libelle', e.target.value)} placeholder="Ce qu’on vérifie" className="sm:flex-1 bg-white" />
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <Button variant="ghost" size="icon" className="h-8 w-8" disabled={pIdx === 0} onClick={() => deplacerLigne(sIdx, pIdx, -1)} title="Monter"><ArrowUp className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8" disabled={pIdx === pts.length - 1} onClick={() => deplacerLigne(sIdx, pIdx, 1)} title="Descendre"><ArrowDown className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-red-500 hover:text-red-700" onClick={() => supprimerLigne(sIdx, pIdx)} title="Supprimer la ligne"><Trash2 className="h-4 w-4" /></Button>
                    </div>
                  </div>
                );
              })}
              <Button variant="outline" size="sm" onClick={() => ajouterLigne(sIdx)} className="mt-1"><Plus className="h-4 w-4 mr-1" />Ajouter une ligne</Button>
            </CardContent>
          </Card>
        );
      })}

      <Button variant="outline" onClick={ajouterSection}><Plus className="h-4 w-4 mr-1" />Ajouter une section</Button>
    </div>
  );
}
