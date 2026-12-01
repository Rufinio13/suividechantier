import React, { useEffect, useMemo, useRef, useState } from 'react';
import { format, startOfMonth, endOfMonth, eachWeekOfInterval, eachDayOfInterval, isSameMonth, parseISO, addMonths, subMonths, startOfWeek, endOfWeek, isWithinInterval, startOfDay, isWeekend } from 'date-fns';
import { fr } from 'date-fns/locale';
import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useSousTraitant } from '@/context/SousTraitantContext';
import { PASTILLE_MODIF_CLASS } from '@/components/planning/TacheModificationInfo';
import { tacheTravailleLe } from '@/lib/joursOuvres';
import { estTacheFinie } from '@/lib/tacheStatut';

const JOURS_FERIES = [
  '2025-01-01', '2025-04-21', '2025-05-01', '2025-05-08', '2025-05-29', '2025-06-09',
  '2025-07-14', '2025-08-15', '2025-11-01', '2025-11-11', '2025-12-25',
  '2026-01-01', '2026-04-06', '2026-05-01', '2026-05-08', '2026-05-14', '2026-05-25',
  '2026-07-14', '2026-08-15', '2026-11-01', '2026-11-11', '2026-12-25',
];

// Rayures diagonales des tâches non attribuées (par-dessus la couleur de statut)
const HACHURES = {
  backgroundImage: 'repeating-linear-gradient(135deg, rgba(51, 65, 85, 0.22) 0 3px, transparent 3px 8px)',
};

export function CalendrierView({
  taches = [],
  lots = [],
  conflictsByChantier = {},
  onEditTache,
  onAddTache,
  chantierColors = null,
  chantierNoms = null,
  readOnly = false,
  isArtisanView = false,
  notifications = [],
  indisponibiliteDates = null,
  onToggleIndisponibilite = null,
  canManageIndisponibilites = false,
  modifsNonVuesParTache = null,
  onMarquerTachesVues = null,
  onNotificationsVues = null
}) {
  const { isArtisanIndisponible } = useSousTraitant();
  const [currentDate, setCurrentDate] = useState(new Date());
  // Tâches marquées vues pendant cette visite : leur pastille reste affichée jusqu'à ce qu'on quitte le calendrier
  const [pastillesVuesCetteVisite, setPastillesVuesCetteVisite] = useState(() => new Set());

  const hasPastilleModif = (tacheId) =>
    !!modifsNonVuesParTache?.[tacheId]?.length || pastillesVuesCetteVisite.has(tacheId);

  const goToPreviousMonth = () => setCurrentDate(prev => subMonths(prev, 1));
  const goToNextMonth = () => setCurrentDate(prev => addMonths(prev, 1));
  const goToToday = () => setCurrentDate(new Date());

  const handleDayClick = (day) => {
    const dateStr = format(day, 'yyyy-MM-dd');

    if (canManageIndisponibilites && onToggleIndisponibilite) {
      onToggleIndisponibilite(dateStr);
      return;
    }

    if (readOnly || !onAddTache) return;

    console.log('📅 Clic sur date:', dateStr);
    onAddTache(dateStr);
  };

  const getTacheColorByChantier = (tache) => {
    if (!chantierColors || !tache.chantierid) {
      return 'bg-gray-100 border-gray-300 text-gray-600';
    }
    
    const color = chantierColors[tache.chantierid];
    if (!color) return 'bg-gray-100 border-gray-300 text-gray-600';
    
    const isEnRetard = isArtisanView &&
                       tache.datefin &&
                       new Date(tache.datefin) < new Date() &&
                       !tache.artisan_termine &&
                       !tache.constructeur_valide &&
                       !tache.terminee;

    return {
      backgroundColor: `${color}20`,
      borderColor: isEnRetard ? '#dc2626' : color,
      color: color,
      borderWidth: '2px'
    };
  };

  const getColorForDay = (tache, dayStr) => {
    if (!tache.datedebut || !tache.datefin) return 'bg-gray-100 border-gray-300 text-gray-600';

    const tacheDateDebut = parseISO(tache.datedebut);
    const tacheDateFin = parseISO(tache.datefin);
    const today = startOfDay(new Date());

    let hasConflictThisDay = false;
    let hasIndisponibiliteThisDay = false;
    if (tache.assignetype === 'soustraitant' && tache.assigneid && !estTacheFinie(tache)) {
      try {
        const key = `${tache.assigneid}-${dayStr}`;
        const conflict = conflictsByChantier[key];

        if (conflict && conflict.chantierids && conflict.chantierids.length > 1) {
          hasConflictThisDay = true;
        }
        if (isArtisanIndisponible(tache.assigneid, dayStr)) {
          hasIndisponibiliteThisDay = true;
        }
      } catch (err) {
        console.error("Erreur check conflit:", err);
      }
    }

    if (hasConflictThisDay || hasIndisponibiliteThisDay) {
      return 'bg-red-100 border-red-400 text-red-800';
    }
    else if (tache.artisan_termine && !tache.constructeur_valide) {
      return 'bg-yellow-100 border-yellow-400 text-yellow-800';
    }
    else if (tache.constructeur_valide || tache.terminee) {
      return 'bg-blue-100 border-blue-400 text-blue-800';
    } 
    else if (tacheDateFin < today) {
      return 'bg-orange-100 border-orange-400 text-orange-800';
    } else {
      return 'bg-green-100 border-green-400 text-green-800';
    }
  };

  const weeks = useMemo(() => {
    const start = startOfMonth(currentDate);
    const end = endOfMonth(currentDate);
    
    return eachWeekOfInterval(
      { start, end },
      { weekStartsOn: 1 }
    ).map(weekStart => {
      const weekEnd = endOfWeek(weekStart, { weekStartsOn: 1 });
      const days = eachDayOfInterval({ start: weekStart, end: weekEnd });
      
      return {
        weekStart,
        weekEnd,
        days,
        weekNumber: format(weekStart, 'w', { locale: fr })
      };
    });
  }, [currentDate]);

  // Afficher un mois vaut consultation des tâches modifiées qui y apparaissent
  useEffect(() => {
    if (!onMarquerTachesVues || !modifsNonVuesParTache || !weeks.length) return;
    const debut = format(weeks[0].weekStart, 'yyyy-MM-dd');
    const fin = format(weeks[weeks.length - 1].weekEnd, 'yyyy-MM-dd');

    const ids = taches
      .filter(t => {
        if (!t.datedebut || !modifsNonVuesParTache[t.id]?.length) return false;
        const tDebut = format(parseISO(t.datedebut), 'yyyy-MM-dd');
        const tFin = t.datefin ? format(parseISO(t.datefin), 'yyyy-MM-dd') : tDebut;
        return tDebut <= fin && tFin >= debut;
      })
      .map(t => t.id);
    if (!ids.length) return;

    setPastillesVuesCetteVisite(prev => new Set([...prev, ...ids]));
    onMarquerTachesVues(ids);
  }, [weeks, taches, modifsNonVuesParTache]);

  // Artisan : afficher un mois vaut consultation des notifications (nouvelle tâche /
  // date modifiée) de ses tâches → marquées vues tout de suite (la sidebar se met à jour).
  // Dans le calendrier, la pastille reste visible tant qu'on reste sur ce mois.
  const moisAffiche = format(currentDate, 'yyyy-MM');
  const [notifsVuesCetteVisite, setNotifsVuesCetteVisite] = useState(() => new Set());
  const notifsEnvoyeesRef = useRef(new Set()); // une seule tentative par notification et par visite
  const moisPrecedentRef = useRef(moisAffiche);

  useEffect(() => {
    if (moisPrecedentRef.current !== moisAffiche) {
      moisPrecedentRef.current = moisAffiche;
      setNotifsVuesCetteVisite(new Set());
    }
    if (!onNotificationsVues) return;
    const debut = format(startOfMonth(currentDate), 'yyyy-MM-dd');
    const fin = format(endOfMonth(currentDate), 'yyyy-MM-dd');
    const tachesDuMois = new Set(
      taches
        .filter(t => {
          if (!t.datedebut) return false;
          const tDebut = format(parseISO(t.datedebut), 'yyyy-MM-dd');
          const tFin = t.datefin ? format(parseISO(t.datefin), 'yyyy-MM-dd') : tDebut;
          return tDebut <= fin && tFin >= debut;
        })
        .map(t => t.id)
    );
    const ids = notifications
      .filter(n => !n.vu && tachesDuMois.has(n.tache_id) && !notifsEnvoyeesRef.current.has(n.id))
      .map(n => n.id);
    if (!ids.length) return;

    ids.forEach(id => notifsEnvoyeesRef.current.add(id));

    setNotifsVuesCetteVisite(prev => new Set([...prev, ...ids]));
    onNotificationsVues(ids);
  }, [moisAffiche, taches, notifications]);

  const tachesAvecLot = useMemo(() => {
    return taches.map(tache => {
      const lot = lots.find(l => l.id === tache.lotid);
      const lotNom = lot?.lot || 'Sans lot';
      
      // Artisan : nom du client (fourni via chantierNoms) au-dessus du nom de la tâche
      const codeClient = isArtisanView && chantierNoms && tache.chantierid ? chantierNoms[tache.chantierid] : '';
      const displayName = codeClient ? `${codeClient} – ${tache.nom}` : tache.nom;
      
      const isEnRetard = isArtisanView &&
                         tache.datefin &&
                         new Date(tache.datefin) < new Date() &&
                         !tache.artisan_termine &&
                         !tache.constructeur_valide &&
                         !tache.terminee;

      const notifAffichee = (type) => isArtisanView && notifications.some(
        n => n.tache_id === tache.id && n.type === type && (!n.vu || notifsVuesCetteVisite.has(n.id))
      );
      const isNouvelleTache = notifAffichee('nouvelle_tache');
      const isDateModifiee = notifAffichee('date_modifiee');

      return {
        ...tache,
        lotNom,
        displayName,
        codeClient,
        isEnRetard,
        isNouvelleTache,
        isDateModifiee,
      };
    });
  }, [taches, lots, conflictsByChantier, chantierColors, chantierNoms, isArtisanView, notifications, notifsVuesCetteVisite]);

  const getTachesForDay = (day) => {
    const dayStr = format(day, 'yyyy-MM-dd');

    return tachesAvecLot.filter(tache => {
      if (!tache.datedebut) return false;
      // Week-ends / fériés affichés seulement pour les tâches qui y travaillent
      if (!tacheTravailleLe(tache, day)) return false;
      
      const tacheStart = format(parseISO(tache.datedebut), 'yyyy-MM-dd');
      const tacheEnd = tache.datefin ? format(parseISO(tache.datefin), 'yyyy-MM-dd') : tacheStart;
      
      return dayStr >= tacheStart && dayStr <= tacheEnd;
    }).map(tache => {
      const tacheColor = chantierColors 
        ? getTacheColorByChantier(tache)
        : getColorForDay(tache, dayStr);
      
      return {
        ...tache,
        tacheColor: typeof tacheColor === 'string' ? tacheColor : null,
        tacheStyle: typeof tacheColor === 'object' ? tacheColor : null
      };
    });
  };

  const legende = (
    <>
      {!chantierColors && (
        <div className="flex flex-wrap gap-3 text-xs items-center">
          <span className="font-medium">Légende :</span>
          <span className="flex items-center gap-1">
            <div className="w-4 h-4 rounded bg-green-500"></div>
            À faire
          </span>
          <span className="flex items-center gap-1">
            <div className="w-4 h-4 rounded bg-yellow-500"></div>
            Terminée par artisan
          </span>
          <span className="flex items-center gap-1">
            <div className="w-4 h-4 rounded bg-blue-500"></div>
            Validée
          </span>
          <span className="flex items-center gap-1">
            <div className="w-4 h-4 rounded bg-orange-500"></div>
            En retard
          </span>
          <span className="flex items-center gap-1">
            <div className="w-4 h-4 rounded bg-red-600"></div>
            {isArtisanView ? 'Jour indisponible' : 'Conflit / Artisan indisponible'}
          </span>
          {!isArtisanView && (
            <span className="flex items-center gap-1">
              <div className="w-4 h-4 rounded border border-dashed border-green-500 bg-green-100" style={HACHURES}></div>
              À attribuer (aucun artisan)
            </span>
          )}
          {modifsNonVuesParTache && (
            <span className="flex items-center gap-1">
              <div className={cn('w-3 h-3 rounded-full', PASTILLE_MODIF_CLASS)}></div>
              Planning modifié (à consulter)
            </span>
          )}
        </div>
      )}

      {canManageIndisponibilites && (
        <div className="flex flex-wrap gap-3 text-xs items-center">
          <span className="flex items-center gap-1">
            <div className="w-4 h-4 rounded bg-gray-300"></div>
            Indisponible — cliquez sur un jour pour basculer votre disponibilité
          </span>
        </div>
      )}
    </>
  );

  return (
    <div className="space-y-4">
      {/* Artisan : légende au-dessus du calendrier */}
      {isArtisanView && legende}

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={goToPreviousMonth}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <h2 className="text-xl font-bold min-w-[200px] text-center">
            {format(currentDate, 'MMMM yyyy', { locale: fr })}
          </h2>
          <Button variant="outline" size="sm" onClick={goToNextMonth}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
        <Button variant="outline" size="sm" onClick={goToToday}>
          Aujourd'hui
        </Button>
      </div>

      <div className="border rounded-lg overflow-hidden">
        <div className="grid grid-cols-8 bg-muted border-b">
          <div className="p-2 text-center text-sm font-medium">Semaine</div>
          {['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map(day => (
            <div key={day} className="p-2 text-center text-sm font-medium">
              {day}
            </div>
          ))}
        </div>

        {weeks.map((week, weekIndex) => (
          <div key={weekIndex} className="grid grid-cols-8 border-b last:border-b-0">
            <div className="border-r p-2 bg-muted/30 flex items-start justify-center">
              <div className="text-xs font-medium">S-{week.weekNumber}</div>
            </div>

            {week.days.map((day, dayIndex) => {
              const isCurrentMonth = isSameMonth(day, currentDate);
              const isToday = format(day, 'yyyy-MM-dd') === format(new Date(), 'yyyy-MM-dd');
              const dayStr = format(day, 'yyyy-MM-dd');
              const isWeekendDay = isWeekend(day);
              const isFerie = JOURS_FERIES.includes(dayStr);
              const isNonOuvre = isWeekendDay || isFerie;
              const tachesForDay = getTachesForDay(day);
              const isIndisponible = !!indisponibiliteDates?.has(dayStr);
              // Ajout de tâche possible aussi un week-end / férié (tâche exceptionnelle)
              const canClickDay = canManageIndisponibilites ? !isNonOuvre : !readOnly;

              return (
                <div
                  key={dayIndex}
                  className={cn(
                    'border-r last:border-r-0 p-1 min-h-[100px]',
                    !isCurrentMonth && 'bg-muted/20',
                    isToday && 'bg-blue-50',
                    isNonOuvre && isCurrentMonth && !isToday && 'bg-slate-100',
                    isIndisponible && isCurrentMonth && 'bg-gray-300',
                    canClickDay && isCurrentMonth && 'cursor-pointer hover:opacity-90'
                  )}
                  title={canManageIndisponibilites && isCurrentMonth && !isNonOuvre ? (isIndisponible ? 'Cliquer pour vous rendre disponible' : 'Cliquer pour vous déclarer indisponible') : undefined}
                  onClick={() => {
                    if (isCurrentMonth && canClickDay) {
                      handleDayClick(day);
                    }
                  }}
                >
                  <div className={cn(
                    'text-xs font-medium mb-1',
                    !isCurrentMonth && 'text-muted-foreground',
                    isToday && 'text-blue-600 font-bold'
                  )}>
                    {format(day, 'd')}
                  </div>

                  {isIndisponible && tachesForDay.length === 0 && (
                    <div className="text-[10px] text-gray-600 font-medium text-center mt-2">
                      Indisponible
                    </div>
                  )}

                  <div className="space-y-1">
                    {tachesForDay.map((tache, idx) => {
                      // Tâche sans artisan ni fournisseur : hachures sur la couleur de statut
                      const nonAttribuee = !isArtisanView && !tache.assigneid;
                      return (
                      <div
                        key={`${tache.id}-${idx}`}
                        className={cn(
                          'p-1 rounded border text-[10px] transition-opacity relative',
                          tache.tacheColor || '',
                          nonAttribuee && 'border-dashed',
                          onEditTache && 'cursor-pointer hover:opacity-80'
                        )}
                        style={{ ...(tache.tacheStyle || {}), ...(nonAttribuee ? HACHURES : {}) }}
                        title={`${tache.lotNom}: ${tache.displayName}${nonAttribuee ? ' — À attribuer' : ''}${onEditTache ? ' - Cliquer pour voir détails' : ''}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (onEditTache) {
                            onEditTache(tache);
                          }
                        }}
                      >
                        <div className="font-medium flex items-center gap-1">
                          {/* Artisan : pas de pastille (les nouveautés sont listées au-dessus du calendrier) */}
                          {!isArtisanView && hasPastilleModif(tache.id) && (
                            <span
                              className={cn('inline-block w-2 h-2 rounded-full flex-shrink-0', PASTILLE_MODIF_CLASS)}
                              title="Planning modifié"
                            ></span>
                          )}

                          {tache.codeClient ? (
                            <span className="min-w-0">
                              <span className="block truncate font-bold">{tache.codeClient}</span>
                              <span className="block truncate font-normal">{tache.nom}</span>
                            </span>
                          ) : (
                            <span className="truncate">{tache.displayName}</span>
                          )}
                        </div>
                      </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>

      {/* Constructeur : légende sous le calendrier */}
      {!isArtisanView && legende}
    </div>
  );
}
