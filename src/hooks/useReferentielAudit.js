// Référentiel d'audit de la société (table referentiel_audit).
// Tant que la société n'a rien enregistré, on propose la grille EVAbois 004C par défaut.
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabaseClient';
import { useAuth } from '@/hooks/useAuth';
import { GRILLE_AUDIT_DEFAUT } from '@/lib/grilleAudit';

const copie = (grille) => JSON.parse(JSON.stringify(grille));

export function useReferentielAudit() {
  const { user, profile } = useAuth();
  const nomsociete = profile?.nomsociete;
  const [grille, setGrille] = useState(() => copie(GRILLE_AUDIT_DEFAUT));
  const [estEnregistre, setEstEnregistre] = useState(false); // false = grille par défaut, jamais enregistrée
  const [updatedAt, setUpdatedAt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const charger = useCallback(async () => {
    if (!nomsociete) return;
    setLoading(true);
    setError(null);
    const { data, error: err } = await supabase
      .from('referentiel_audit')
      .select('grille, updated_at')
      .eq('nomsociete', nomsociete)
      .maybeSingle();
    if (err) {
      console.error('❌ Chargement référentiel audit:', err);
      setError(err);
    } else if (data && Array.isArray(data.grille) && data.grille.length > 0) {
      setGrille(data.grille);
      setEstEnregistre(true);
      setUpdatedAt(data.updated_at);
    } else {
      setGrille(copie(GRILLE_AUDIT_DEFAUT));
      setEstEnregistre(false);
      setUpdatedAt(null);
    }
    setLoading(false);
  }, [nomsociete]);

  useEffect(() => { charger(); }, [charger]);

  const enregistrer = useCallback(async (nouvelleGrille) => {
    if (!nomsociete) throw new Error('Société inconnue');
    const { data, error: err } = await supabase
      .from('referentiel_audit')
      .upsert({ nomsociete, grille: nouvelleGrille, modifie_par: user?.id }, { onConflict: 'nomsociete' })
      .select('grille, updated_at')
      .single();
    if (err) throw err;
    setGrille(data.grille);
    setEstEnregistre(true);
    setUpdatedAt(data.updated_at);
    return data.grille;
  }, [nomsociete, user?.id]);

  return { grille, estEnregistre, updatedAt, loading, error, enregistrer, recharger: charger, nomsociete };
}
