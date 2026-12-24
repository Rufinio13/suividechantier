import React, { useEffect, useState, useMemo } from "react";
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useChantier } from '@/context/ChantierContext.jsx';
import { useSAV } from '@/context/SAVContext.jsx';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Clock, CheckCircle, GanttChartSquare, Wrench } from 'lucide-react';
import { GlobalGanttChart } from '@/components/dashboard/GlobalGanttChart.jsx';
import { subWeeks, startOfDay } from 'date-fns';
import { useAuth } from '@/hooks/useAuth';

export function Dashboard() {
  const { chantiers, taches, sousTraitants, loading: chantierLoading } = useChantier();
  const { demandesSAV, loading: savLoading } = useSAV();
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/login');
    }
  }, [authLoading, user, navigate]);

  const chantiersEnCoursPourGantt = useMemo(
    () => chantiers.filter(c => c.statut === 'En cours'),
    [chantiers]
  );

  const defaultStartDateForGantt = useMemo(
    () => subWeeks(startOfDay(new Date()), 1),
    []
  );

  if (authLoading || chantierLoading || savLoading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#9FC760] mx-auto mb-3"></div>
          <p style={{ color: '#A3806D' }}>Chargement...</p>
        </div>
      </div>
    );
  }

  const chantiersEnCoursCount = chantiers.filter(c => c.statut === 'En cours').length;
  const chantiersReceptionnesCount = chantiers.filter(c => c.statut === 'Réceptionné').length;
  const savOuvertes = demandesSAV ? demandesSAV.filter(s => !s.constructeur_valide).length : 0;


  const handleStatutCardClick = (statut) => {
    navigate(`/chantiers?statut=${encodeURIComponent(statut)}`);
  };

  // Cases de statut : côte à côte sur téléphone comme sur PC
  const cases = [
    { cle: 'encours', libelle: 'En cours', libelleLong: 'Chantiers en cours', valeur: chantiersEnCoursCount, icone: Clock,
      fond: '#683B11', texte: '#ffffff', onClick: () => handleStatutCardClick('En cours') },
    { cle: 'receptionnes', libelle: 'Réceptionnés', libelleLong: 'Chantiers réceptionnés', valeur: chantiersReceptionnesCount, icone: CheckCircle,
      fond: '#9FC760', texte: '#2d5a0e', onClick: () => handleStatutCardClick('Réceptionné') },
    { cle: 'sav', libelle: 'SAV', libelleLong: 'SAV ouverts', valeur: savOuvertes, icone: Wrench,
      fond: '#F8B45B', texte: '#633806', onClick: () => navigate('/sav') },
  ];

  return (
    <div className="space-y-4 sm:space-y-6">
      <h1 className="text-2xl sm:text-3xl font-bold tracking-tight" style={{ color: '#683B11' }}>
        Tableau de bord
      </h1>

      {/* Statistiques */}
      <motion.div
        className="grid grid-cols-3 gap-2 sm:gap-4"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.1 }}
      >
        {cases.map(({ cle, libelle, libelleLong, valeur, icone: Icone, fond, texte, onClick }) => (
          <button
            key={cle}
            type="button"
            onClick={onClick}
            className="relative overflow-hidden rounded-xl p-3 sm:p-5 text-left shadow-sm hover:shadow-lg active:scale-[0.98] transition-all"
            style={{ background: fond, color: texte }}
          >
            <p className="text-xs sm:text-sm font-medium opacity-90 leading-tight">
              <span className="sm:hidden">{libelle}</span>
              <span className="hidden sm:inline">{libelleLong}</span>
            </p>
            <p className="mt-1 text-3xl sm:text-4xl font-bold leading-none">{valeur}</p>
            <Icone className="absolute right-2 bottom-2 sm:right-4 sm:bottom-4 h-6 w-6 sm:h-9 sm:w-9 opacity-25" />
          </button>
        ))}
      </motion.div>

      {/* Planning Gantt */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.15 }}
      >
        <Card className="border border-[#e8e2d9] shadow-sm bg-white">
          <CardHeader className="px-3 py-3 sm:px-6 sm:py-4">
            <CardTitle
              className="text-base sm:text-lg flex items-center font-bold uppercase tracking-wide"
              style={{ color: '#683B11', letterSpacing: '0.5px' }}
            >
              <GanttChartSquare className="mr-2 sm:mr-3 h-5 w-5" style={{ color: '#F8B45B' }} />
              Planning
              <span className="ml-2 text-xs sm:text-sm font-normal normal-case tracking-normal text-slate-500">
                {chantiersEnCoursPourGantt.length} chantier(s) en cours
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="px-2 pb-3 sm:px-6 sm:pb-6">
            {chantiersEnCoursPourGantt.length > 0 ? (
              <GlobalGanttChart
                chantiers={chantiersEnCoursPourGantt}
                taches={taches}
                sousTraitants={sousTraitants}
                initialStartDate={defaultStartDateForGantt}
              />
            ) : (
              <div className="text-center py-8" style={{ color: '#A3806D' }}>
                <GanttChartSquare className="mx-auto h-12 w-12 mb-2 opacity-40" />
                Aucun chantier en cours pour afficher le planning.
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}