// Audits d'un chantier (table audits_chantier) : chargement, création, mise à jour, suppression.
// Sans chantierId, charge tous les audits de la société (page « Audit chantier »).
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabaseClient';
import { useAuth } from '@/hooks/useAuth';
import { calculerScoreAudit } from '@/lib/grilleAudit';

// Champs de score calculés à partir de la grille et des résultats
export function champsScore(grille, resultats) {
  const { sections, score, scoreMax, noteSur20 } = calculerScoreAudit(grille, resultats);
  return { scores_sections: sections, score, score_max: scoreMax, note_sur_20: noteSur20 };
}

const trier = (liste) =>
  [...liste].sort((a, b) => (b.date_audit || '').localeCompare(a.date_audit || '') || (b.created_at || '').localeCompare(a.created_at || ''));

export function useAuditsChantier(chantierId = null) {
  const { profile } = useAuth();
  const societe = profile?.nomsociete;
  const [audits, setAudits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const charger = useCallback(async () => {
    if (!societe) return;
    setLoading(true);
    setError(null);
    let q = supabase.from('audits_chantier').select('*');
    q = chantierId ? q.eq('chantier_id', chantierId) : q.eq('nomsociete', societe);
    const { data, error: err } = await q.order('date_audit', { ascending: false });
    if (err) {
      console.error('❌ Chargement audits:', err);
      setError(err);
    } else {
      setAudits(trier(data || []));
    }
    setLoading(false);
  }, [chantierId, societe]);

  useEffect(() => { charger(); }, [charger]);

  const creerAudit = useCallback(async ({ chantier, grille, conducteurId, conducteurNom, dateAudit }) => {
    const auditeurNom = [profile?.prenom, profile?.nom].filter(Boolean).join(' ') || profile?.mail || null;
    const payload = {
      chantier_id: chantier.id,
      nomsociete: chantier.nomsociete || societe,
      date_audit: dateAudit,
      auditeur_id: profile?.id,
      auditeur_nom: auditeurNom,
      conducteur_id: conducteurId || null,
      conducteur_nom: conducteurNom || null,
      grille,
      resultats: {},
      statut: 'brouillon',
      ...champsScore(grille, {}),
    };
    const { data, error: err } = await supabase.from('audits_chantier').insert(payload).select().single();
    if (err) throw err;
    setAudits((prev) => trier([data, ...prev]));
    return data;
  }, [profile, societe]);

  // Les scores sont recalculés à chaque enregistrement des résultats
  const majAudit = useCallback(async (audit, updates) => {
    const fusion = { ...audit, ...updates };
    const payload = { ...updates };
    if ('resultats' in updates || 'grille' in updates) Object.assign(payload, champsScore(fusion.grille, fusion.resultats));
    const { data, error: err } = await supabase.from('audits_chantier').update(payload).eq('id', audit.id).select().single();
    if (err) throw err;
    setAudits((prev) => trier(prev.map((a) => (a.id === data.id ? data : a))));
    return data;
  }, []);

  const supprimerAudit = useCallback(async (id) => {
    const { error: err } = await supabase.from('audits_chantier').delete().eq('id', id);
    if (err) throw err;
    setAudits((prev) => prev.filter((a) => a.id !== id));
  }, []);

  return { audits, loading, error, recharger: charger, creerAudit, majAudit, supprimerAudit };
}
