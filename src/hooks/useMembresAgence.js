// Membres de l'agence (comptes constructeur de la société), pour choisir un conducteur de travaux.
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabaseClient';
import { useAuth } from '@/hooks/useAuth';

let cache = null; // { societe, membres }

export const nomMembre = (m) => [m?.prenom, m?.nom].filter(Boolean).join(' ') || 'Sans nom';

export function useMembresAgence() {
  const { profile } = useAuth();
  const societe = profile?.nomsociete;
  const [membres, setMembres] = useState(() => (cache?.societe === societe ? cache.membres : []));
  const [loading, setLoading] = useState(!(cache?.societe === societe));

  useEffect(() => {
    if (!societe) return;
    let annule = false;
    (async () => {
      const { data, error } = await supabase.rpc('lister_membres_agence');
      if (annule) return;
      if (error) {
        console.error('❌ Chargement membres agence:', error);
      } else {
        cache = { societe, membres: data || [] };
        setMembres(data || []);
      }
      setLoading(false);
    })();
    return () => { annule = true; };
  }, [societe]);

  // Conducteurs de travaux d'abord, puis les autres membres actifs
  const membresTries = [...membres]
    .filter((m) => m.actif !== false)
    .sort((a, b) => (a.poste === 'conducteur_travaux' ? 0 : 1) - (b.poste === 'conducteur_travaux' ? 0 : 1) || nomMembre(a).localeCompare(nomMembre(b)));

  const getMembre = (id) => membres.find((m) => m.id === id) || null;

  return { membres: membresTries, tousMembres: membres, getMembre, loading };
}
