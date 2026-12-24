import React, { useMemo, useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  parseISO, format, startOfDay, endOfDay, startOfWeek, endOfWeek,
  addWeeks, subWeeks, isPast, eachDayOfInterval, eachWeekOfInterval,
  isSameDay, isSameWeek, isWeekend, nextMonday, getMonth, getDate
} from 'date-fns';
import { fr } from 'date-fns/locale';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { ZoomIn, ZoomOut, Calendar, ChevronLeft, ChevronRight, AlertTriangle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useChantier } from '@/context/ChantierContext';
import { useSousTraitant } from '@/context/SousTraitantContext';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { calculateDateFinLogic, calculateDureeOuvree } from '@/context/chantierContextLogics/tacheLogics';
import { tacheTravailleLe, modeTache, MODES_JOURS_TRAVAILLES } from '@/lib/joursOuvres';
import { estTacheFinie } from '@/lib/tacheStatut';
import { TacheModificationInfo, useModificationsTache, PASTILLE_MODIF_CLASS } from '@/components/planning/TacheModificationInfo';

const MIN_DAY_WIDTH = 16;
const MAX_DAY_WIDTH = 48;
const DEFAULT_DAY_WIDTH = 24;
const ROW_HEIGHT = 40;
const DAY_GAP = 2;
const CHANTIER_COL_WIDTH_DESKTOP = 200;
const CHANTIER_COL_WIDTH_TABLET = 150;
const CHANTIER_COL_WIDTH_MOBILE = 90;
const JOURS_VISIBLES_MOBILE = 7; // sur téléphone, le planning est cadré sur 1 semaine

const JOURS_FERIES = [
  { month: 1, day: 1 }, { month: 5, day: 1 }, { month: 5, day: 8 },
  { month: 7, day: 14 }, { month: 8, day: 15 }, { month: 11, day: 1 },
  { month: 11, day: 11 }, { month: 12, day: 25 },
];

const isJourFerie = (date) => { const m = getMonth(date) + 1; const d = getDate(date); return JOURS_FERIES.some(jf => jf.month === m && jf.day === d); };
const isValidDate = (date) => date instanceof Date && !isNaN(date.getTime());
const safeParseDate = (value) => { if (!value || typeof value !== 'string') return null; const p = parseISO(value); return isValidDate(p) ? p : null; };
const isCurrentWeek = (weekStart) => isSameWeek(weekStart, new Date(), { weekStartsOn: 1 });
const getClosestWorkday = (date) => { if (isWeekend(date)) return nextMonday(date); return date; };

export function GlobalGanttChart({ chantiers, taches, initialStartDate, sousTraitants }) {
  const { updateTache, chantiers: allChantiers, conflictsByChantier, modifsNonVuesParTache } = useChantier();
  const { sousTraitants: allSousTraitants, isArtisanIndisponible } = useSousTraitant();

  const [dayWidth, setDayWidth] = useState(DEFAULT_DAY_WIDTH);
  const [chantierColWidth, setChantierColWidth] = useState(CHANTIER_COL_WIDTH_DESKTOP);
  const [selectedTask, setSelectedTask] = useState(null);
  const [dayTasksList, setDayTasksList] = useState([]);
  const [dayTaskIndex, setDayTaskIndex] = useState(0);
  const [formData, setFormData] = useState({ datedebut: '', duree: '' });
  const [isSaving, setIsSaving] = useState(false);
  const modificationsInfo = useModificationsTache(selectedTask?.id);

  const scrollContainerRef = useRef(null);
  const hasScrolledToToday = useRef(false);
  const cleanTaches = useMemo(() => taches || [], [taches]);

  const [legendeOuverte, setLegendeOuverte] = useState(false);

  // Téléphone : largeur des jours calculée pour voir 1 semaine sans zoomer
  useEffect(() => {
    if (window.innerWidth >= 640 || !scrollContainerRef.current) return;
    const dispo = scrollContainerRef.current.clientWidth;
    if (dispo > 0) {
      const largeur = Math.floor(dispo / JOURS_VISIBLES_MOBILE) - DAY_GAP;
      setDayWidth(Math.max(MIN_DAY_WIDTH, Math.min(MAX_DAY_WIDTH, largeur)));
    }
  }, []);

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth < 640) setChantierColWidth(CHANTIER_COL_WIDTH_MOBILE);
      else if (window.innerWidth < 1024) setChantierColWidth(CHANTIER_COL_WIDTH_TABLET);
      else setChantierColWidth(CHANTIER_COL_WIDTH_DESKTOP);
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const conflictsByDay = useMemo(() => {
    const conflicts = {};
    const stAssignments = {};
    const tachesNonValidees = cleanTaches.filter(t => !estTacheFinie(t));
    tachesNonValidees.forEach(tache => {
      if (tache.assignetype === 'soustraitant' && tache.assigneid && tache.datedebut && tache.datefin) {
        const startDate = safeParseDate(tache.datedebut);
        const endDate = safeParseDate(tache.datefin);
        if (!startDate || !endDate) return;
        const days = eachDayOfInterval({ start: startOfDay(startDate), end: endOfDay(endDate) });
        days.forEach(day => {
          if (!tacheTravailleLe(tache, day)) return;
          const dayKey = format(day, 'yyyy-MM-dd');
          const stId = tache.assigneid;
          if (!stAssignments[dayKey]) stAssignments[dayKey] = {};
          if (!stAssignments[dayKey][stId]) stAssignments[dayKey][stId] = [];
          stAssignments[dayKey][stId].push({ tacheId: tache.id, chantierid: tache.chantierid });
        });
      }
    });
    Object.keys(stAssignments).forEach(dayKey => {
      Object.keys(stAssignments[dayKey]).forEach(stId => {
        const chantierIds = [...new Set(stAssignments[dayKey][stId].map(a => a.chantierid))];
        if (chantierIds.length > 1) {
          if (!conflicts[dayKey]) conflicts[dayKey] = new Set();
          chantierIds.forEach(cid => conflicts[dayKey].add(cid));
        }
      });
    });
    return conflicts;
  }, [cleanTaches]);

  const getTaskColor = (tache, hasConflict) => {
    if (hasConflict) return 'bg-red-600';
    if (tache.artisan_termine && !tache.constructeur_valide) return 'bg-yellow-500';
    if (tache.constructeur_valide || tache.terminee) return 'bg-blue-500';
    const dateFinTache = safeParseDate(tache.datefin);
    if (dateFinTache && isPast(endOfDay(dateFinTache))) return 'bg-orange-500';
    return 'bg-green-500';
  };

  const ganttData = useMemo(() => {
    const today = startOfDay(new Date());
    const todayWorkday = getClosestWorkday(today);
    if (chantiers.length === 0) {
      const defaultStartWeek = startOfWeek(todayWorkday, { weekStartsOn: 1 });
      return { items: [], overallStartDate: defaultStartWeek, overallEndDate: endOfWeek(addWeeks(defaultStartWeek, 4), { weekStartsOn: 1 }) };
    }
    const items = chantiers.map((chantier) => {
      const chantierTaches = cleanTaches.filter(t => t.chantierid === chantier.id);
      let earliestTaskDate = null;
      chantierTaches.forEach(tache => { const s = safeParseDate(tache.datedebut); if (s && (!earliestTaskDate || s < earliestTaskDate)) earliestTaskDate = s; });
      const daysTasks = new Map();
      chantierTaches.forEach(tache => {
        const s = safeParseDate(tache.datedebut); const e = safeParseDate(tache.datefin);
        if (s && e) {
          const days = eachDayOfInterval({ start: startOfDay(s), end: endOfDay(e) });
          days.forEach(day => {
            if (tacheTravailleLe(tache, day)) {
              const key = format(day, 'yyyy-MM-dd');
              if (!daysTasks.has(key)) daysTasks.set(key, []);
              daysTasks.get(key).push(tache);
            }
          });
        }
      });
      return { id: chantier.id, name: chantier.nomchantier, daysTasks, tasks: chantierTaches, earliestTaskDate: earliestTaskDate || new Date(8640000000000000) };
    });
    items.sort((a, b) => a.earliestTaskDate - b.earliestTaskDate);
    let overallStartDate = null, overallEndDate = null;
    items.forEach(item => {
      item.tasks.forEach(tache => {
        const s = safeParseDate(tache.datedebut); const e = safeParseDate(tache.datefin);
        if (s && (!overallStartDate || s < overallStartDate)) overallStartDate = s;
        if (e && (!overallEndDate || e > overallEndDate)) overallEndDate = e;
      });
    });
    const oneWeekBefore = startOfWeek(subWeeks(todayWorkday, 1), { weekStartsOn: 1 });
    if (!overallStartDate) overallStartDate = oneWeekBefore;
    else if (overallStartDate > oneWeekBefore) overallStartDate = oneWeekBefore;
    if (!overallEndDate || todayWorkday > overallEndDate) overallEndDate = addWeeks(todayWorkday, 8);
    overallStartDate = startOfWeek(overallStartDate, { weekStartsOn: 1 });
    overallEndDate = endOfWeek(overallEndDate, { weekStartsOn: 1 });
    return { items, overallStartDate, overallEndDate };
  }, [chantiers, cleanTaches]);

  const { items, overallStartDate, overallEndDate } = ganttData;

  if (items.length === 0 && chantiers.length > 0) return <p className="text-muted-foreground text-center py-8">Aucune tâche planifiée pour les chantiers en cours.</p>;
  if (chantiers.length === 0) return <p className="text-muted-foreground text-center py-8">Aucun chantier en cours à afficher.</p>;

  const handleZoomIn = () => setDayWidth(prev => Math.min(MAX_DAY_WIDTH, prev + 4));
  const handleZoomOut = () => setDayWidth(prev => Math.max(MIN_DAY_WIDTH, prev - 4));
  const allDays = eachDayOfInterval({ start: overallStartDate, end: overallEndDate });
  const targetScrollDay = getClosestWorkday(startOfDay(new Date()));

  const weekHeaders = useMemo(() => {
    const weeks = eachWeekOfInterval({ start: overallStartDate, end: overallEndDate }, { weekStartsOn: 1 });
    return weeks.map(weekStart => {
      const weekEnd = endOfWeek(weekStart, { weekStartsOn: 1 });
      const daysInWeek = eachDayOfInterval({ start: weekStart > overallStartDate ? weekStart : overallStartDate, end: weekEnd < overallEndDate ? weekEnd : overallEndDate });
      return { startDate: weekStart, label: format(weekStart, "'S'ww", { locale: fr }), isCurrentWeek: isCurrentWeek(weekStart), daysCount: daysInWeek.length };
    });
  }, [overallStartDate, overallEndDate]);

  const monthHeaders = useMemo(() => {
    const months = [];
    let currentMonth = null, dayCount = 0;
    allDays.forEach((day, index) => {
      const monthKey = format(day, 'yyyy-MM');
      if (monthKey !== currentMonth) {
        if (currentMonth !== null) months.push({ monthKey: currentMonth, name: format(allDays[index - 1], 'MMM yyyy', { locale: fr }), daysCount: dayCount });
        currentMonth = monthKey; dayCount = 1;
      } else { dayCount++; }
      if (index === allDays.length - 1) months.push({ monthKey: currentMonth, name: format(day, 'MMM yyyy', { locale: fr }), daysCount: dayCount });
    });
    return months.map(m => ({ ...m, width: m.daysCount * (dayWidth + DAY_GAP) }));
  }, [allDays, dayWidth]);

  const getDayPosition = (dayIndex) => dayIndex * (dayWidth + DAY_GAP);
  const totalWidth = getDayPosition(allDays.length);
  const chartHeight = items.length * ROW_HEIGHT + 100;

  useEffect(() => {
    if (scrollContainerRef.current && allDays.length > 0 && !hasScrolledToToday.current) {
      const scrollToToday = () => {
        const mondayIndex = allDays.findIndex(day => isSameDay(day, startOfWeek(new Date(), { weekStartsOn: 1 })));
        if (mondayIndex !== -1) { scrollContainerRef.current.scrollLeft = Math.max(0, getDayPosition(mondayIndex)); hasScrolledToToday.current = true; }
        else {
          const todayIndex = allDays.findIndex(day => isSameDay(day, targetScrollDay));
          if (todayIndex !== -1) { scrollContainerRef.current.scrollLeft = Math.max(0, getDayPosition(todayIndex) - 100); hasScrolledToToday.current = true; }
        }
      };
      setTimeout(scrollToToday, 100); setTimeout(scrollToToday, 300); setTimeout(scrollToToday, 500);
    }
  }, [allDays, dayWidth, targetScrollDay]);

  // Bouton « Aujourd'hui » : revient au lundi de la semaine en cours
  const allerAujourdhui = () => {
    if (!scrollContainerRef.current) return;
    const lundi = allDays.findIndex(day => isSameDay(day, startOfWeek(new Date(), { weekStartsOn: 1 })));
    const idx = lundi !== -1 ? lundi : allDays.findIndex(day => isSameDay(day, targetScrollDay));
    if (idx !== -1) scrollContainerRef.current.scrollTo({ left: Math.max(0, getDayPosition(idx)), behavior: 'smooth' });
  };

  const selectTaskAtIndex = (tasksForDay, index, chantierName) => {
    const tache = tasksForDay[index];
    const mode = modeTache(tache);
    const duree = tache.datedebut && tache.datefin ? calculateDureeOuvree(tache.datedebut, tache.datefin, mode) : '';
    setDayTasksList(tasksForDay);
    setDayTaskIndex(index);
    setSelectedTask({ ...tache, chantierName });
    setFormData({ datedebut: tache.datedebut || '', duree: duree || '', jours_travailles: mode });
  };

  const handleTaskClick = (tasksForDay, chantierName) => {
    // On ouvre en priorité la première tâche dont le planning a été modifié
    const indexModifiee = tasksForDay.findIndex(t => modifsNonVuesParTache?.[t.id]?.length);
    selectTaskAtIndex(tasksForDay, indexModifiee === -1 ? 0 : indexModifiee, chantierName);
  };

  const handlePrevTask = () => {
    if (dayTaskIndex > 0) selectTaskAtIndex(dayTasksList, dayTaskIndex - 1, selectedTask.chantierName);
  };

  const handleNextTask = () => {
    if (dayTaskIndex < dayTasksList.length - 1) selectTaskAtIndex(dayTasksList, dayTaskIndex + 1, selectedTask.chantierName);
  };

  // Le mail à l'artisan (si dates changées) est envoyé par updateTache
  const handleSave = async () => {
    if (!selectedTask) return;
    if (!formData.datedebut || !formData.duree) { alert('La date de début et la durée sont obligatoires'); return; }
    const dureeNum = parseInt(formData.duree, 10);
    if (isNaN(dureeNum) || dureeNum < 1) { alert('La durée doit être un nombre positif'); return; }

    const nouvelleDatatefin = calculateDateFinLogic(formData.datedebut, dureeNum, formData.jours_travailles);
    setIsSaving(true);

    try {
      await updateTache(selectedTask.id, {
        nom: selectedTask.nom, description: selectedTask.description,
        chantierid: selectedTask.chantierid, lotid: selectedTask.lotid,
        assigneid: selectedTask.assigneid, assignetype: selectedTask.assignetype,
        datedebut: formData.datedebut, datefin: nouvelleDatatefin,
        jours_travailles: formData.jours_travailles,
        terminee: selectedTask.terminee || false,
      });
      handleCloseDialog();
    } catch (error) {
      console.error('❌ Erreur mise à jour tâche:', error);
      alert('Erreur lors de la mise à jour de la tâche');
    } finally { setIsSaving(false); }
  };

  const handleCloseDialog = () => { setSelectedTask(null); setDayTasksList([]); setDayTaskIndex(0); };

  const selectedTaskAlert = useMemo(() => {
    if (!selectedTask || estTacheFinie(selectedTask) || selectedTask.assignetype !== 'soustraitant' || !selectedTask.assigneid || !selectedTask.datedebut || !selectedTask.datefin) return null;
    try {
      const start = startOfDay(parseISO(selectedTask.datedebut));
      const end = startOfDay(parseISO(selectedTask.datefin));
      const days = eachDayOfInterval({ start, end }).filter(d => tacheTravailleLe(selectedTask, d));

      for (const day of days) {
        const dateStr = format(day, 'yyyy-MM-dd');
        const key = `${selectedTask.assigneid}-${dateStr}`;
        const conflict = conflictsByChantier[key];
        if (conflict && conflict.chantierids && conflict.chantierids.length > 1) {
          const otherIds = conflict.chantierids.filter(id => id !== selectedTask.chantierid);
          if (otherIds.length > 0) {
            const otherNames = otherIds.map(id => allChantiers.find(c => c.id === id)?.nomchantier).filter(Boolean);
            return { message: `Artisan en conflit le ${format(day, 'dd/MM/yyyy')} avec: ${otherNames.join(', ')}` };
          }
        }
      }

      for (const day of days) {
        const dateStr = format(day, 'yyyy-MM-dd');
        if (isArtisanIndisponible(selectedTask.assigneid, dateStr)) {
          return { message: `Artisan indisponible le ${format(day, 'dd/MM/yyyy')}` };
        }
      }
    } catch (err) {
      console.error('Erreur parsing alerte tâche:', err);
    }
    return null;
  }, [selectedTask, conflictsByChantier, allChantiers, isArtisanIndisponible]);

  const getChantierNom = (chantierId) => { const c = allChantiers?.find(c => c.id === chantierId); return c?.nomchantier || 'Chantier inconnu'; };
  const getArtisanNom = (soustraitantId) => { if (!soustraitantId) return 'Non assigné'; const st = allSousTraitants?.find(s => s.id === soustraitantId); return st ? (st.nomsocieteST || `${st.PrenomST} ${st.nomST}`) : 'Inconnu'; };

  return (
    <>
      {/* Barre d'outils : Aujourd'hui, zoom, légende (repliable sur téléphone) */}
      <div className="flex items-center gap-1.5 mb-2">
        <Button variant="outline" size="sm" onClick={allerAujourdhui} className="h-8"><Calendar className="h-3.5 w-3.5 mr-1.5" />Aujourd'hui</Button>
        <Button variant="outline" size="icon" onClick={handleZoomOut} disabled={dayWidth <= MIN_DAY_WIDTH} className="h-8 w-8" title="Dézoomer"><ZoomOut className="h-3.5 w-3.5" /></Button>
        <Button variant="outline" size="icon" onClick={handleZoomIn} disabled={dayWidth >= MAX_DAY_WIDTH} className="h-8 w-8" title="Zoomer"><ZoomIn className="h-3.5 w-3.5" /></Button>
        <button type="button" onClick={() => setLegendeOuverte(o => !o)} className="sm:hidden ml-auto text-xs text-slate-600 underline underline-offset-2">
          {legendeOuverte ? 'Masquer la légende' : 'Légende'}
        </button>
      </div>
      <div className={`${legendeOuverte ? 'flex' : 'hidden'} sm:flex flex-wrap items-center gap-x-3 gap-y-2 text-xs mb-3 px-1`}>
        <span className="font-semibold text-slate-700 hidden sm:inline">Légende :</span>
        <div className="flex items-center gap-1"><div className="w-3 h-3 bg-green-500 rounded"></div><span>À faire</span></div>
        <div className="flex items-center gap-1"><div className="w-3 h-3 bg-yellow-500 rounded"></div><span>Terminée par artisan</span></div>
        <div className="flex items-center gap-1"><div className="w-3 h-3 bg-blue-500 rounded"></div><span>Validée</span></div>
        <div className="flex items-center gap-1"><div className="w-3 h-3 bg-orange-500 rounded"></div><span>En retard</span></div>
        <div className="flex items-center gap-1"><div className="w-3 h-3 bg-red-600 rounded"></div><span>Conflit / Artisan indisponible</span></div>
        <div className="flex items-center gap-1"><div className={`w-3 h-3 rounded-full ${PASTILLE_MODIF_CLASS}`}></div><span>Planning modifié (à consulter)</span></div>
      </div>

      <div className="overflow-x-auto pb-4 bg-slate-50 p-1 rounded-lg shadow-inner relative">
        <div className="flex">
          <div className="flex-shrink-0 bg-slate-200" style={{ width: chantierColWidth }}>
            <div className="h-7 border-r border-slate-300 border-b border-slate-300 flex items-center justify-center bg-slate-200 sticky top-0 z-20"><span className="text-[10px] font-semibold text-slate-700">CHANTIER</span></div>
            <div className="h-6 border-r border-slate-300 border-b border-slate-300 bg-slate-200 sticky top-7 z-20"></div>
            <div className="h-5 border-r border-slate-300 border-b border-slate-300 bg-slate-200 sticky top-13 z-20"></div>
            <div className="border-r border-slate-300">
              {items.map((chantier) => (
                <div key={`label-${chantier.id}`} className="flex items-center px-2 font-semibold text-slate-800 bg-slate-100 border-b border-slate-200/60" style={{ height: ROW_HEIGHT }}>
                  <Link to={`/chantiers/${chantier.id}`} className="truncate hover:underline text-xs w-full" title={chantier.name}>{chantier.name}</Link>
                </div>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-x-auto" ref={scrollContainerRef}>
            <div style={{ minWidth: totalWidth }}>
              <div className="flex sticky top-0 bg-slate-100 z-20 border-b border-slate-300">
                {monthHeaders.map((month, index) => (
                  <div key={`month-${index}`} className="h-7 flex items-center justify-center border-r border-slate-300" style={{ width: month.width }}>
                    <span className="text-[10px] font-medium text-slate-600">{month.name}</span>
                  </div>
                ))}
              </div>
              <div className="flex sticky top-7 bg-slate-100 z-20 border-b border-slate-300" style={{ gap: `${DAY_GAP}px` }}>
                {weekHeaders.map((week, idx) => (
                  <div key={`week-${idx}`} className="h-6 flex items-center justify-center border-r border-slate-200/80 bg-white" style={{ width: week.daysCount * (dayWidth + DAY_GAP) - DAY_GAP }}>
                    <span className="text-[10px] font-medium text-slate-700">{week.label}</span>
                  </div>
                ))}
              </div>
              <div className="flex sticky top-13 bg-slate-50 z-20 border-b border-slate-300" style={{ gap: `${DAY_GAP}px` }}>
                {allDays.map((day, idx) => {
                  const isTargetDay = isSameDay(day, targetScrollDay);
                  const isWE = isWeekend(day); const isFerie = isJourFerie(day);
                  return (
                    <div key={`day-header-${idx}`} className={`h-5 flex flex-col items-center justify-center text-[9px] font-medium ${isTargetDay ? 'bg-blue-500 text-white font-bold' : (isWE || isFerie) ? 'bg-gray-300 text-slate-600' : 'bg-white text-slate-600'}`}
                      style={{ width: dayWidth }} title={format(day, 'dd MMM yyyy', { locale: fr })}>
                      <span className="leading-none">{format(day, 'EEEEE', { locale: fr })}</span>
                      <span className="leading-none text-[8px] opacity-70">{format(day, 'd')}</span>
                    </div>
                  );
                })}
              </div>
              <div className="relative pointer-events-none">
                {allDays.map((day, i) => {
                  const isTargetDay = isSameDay(day, targetScrollDay);
                  const isWE = isWeekend(day); const isFerie = isJourFerie(day);
                  return (
                    <React.Fragment key={`gridline-v-${i}`}>
                      {(isWE || isFerie) && <div className="absolute bg-gray-200" style={{ left: getDayPosition(i), top: 0, width: dayWidth, height: chartHeight - 100, zIndex: 1 }} />}
                      {isTargetDay && !isWE && <div className="absolute bg-blue-200 opacity-30" style={{ left: getDayPosition(i), top: 0, width: dayWidth, height: chartHeight - 100, zIndex: 2 }} />}
                      <div className="absolute border-l border-slate-200/40" style={{ left: getDayPosition(i), top: 0, bottom: 0, height: chartHeight - 100, zIndex: 3 }} />
                    </React.Fragment>
                  );
                })}
              </div>
              <div className="relative" style={{ height: chartHeight - 100 }}>
                {items.map((chantier, chantierIndex) => {
                  const rowTop = chantierIndex * ROW_HEIGHT;
                  return (
                    <React.Fragment key={`chantier-row-${chantier.id}`}>
                      <div className="absolute left-0 right-0 border-b border-slate-200/60" style={{ top: rowTop + ROW_HEIGHT - 1, height: 1, zIndex: 0 }} />
                      {allDays.map((day, dayIndex) => {
                        const dayKey = format(day, 'yyyy-MM-dd');
                        const tasksForDay = chantier.daysTasks.get(dayKey);
                        if (!tasksForDay || tasksForDay.length === 0) return null;
                        const hasConflict = conflictsByDay[dayKey]?.has(chantier.id);
                        const hasIndisponible = tasksForDay.some(t =>
                          !estTacheFinie(t) && t.assignetype === 'soustraitant' && t.assigneid && isArtisanIndisponible(t.assigneid, dayKey)
                        );
                        const firstTask = tasksForDay[0];
                        const boxColor = getTaskColor(firstTask, hasConflict || hasIndisponible);
                        const extraCount = tasksForDay.length - 1;
                        const hasModifNonVue = tasksForDay.some(t => modifsNonVuesParTache?.[t.id]?.length);
                        const tooltipTitle = tasksForDay.length > 1
                          ? `${tasksForDay.map(t => `- ${t.nom}`).join('\n')}\nClic pour modifier`
                          : `${firstTask.nom}\nClic pour modifier`;
                        return (
                          <motion.div key={`${chantier.id}-day-${dayIndex}`}
                            className={`absolute ${boxColor} rounded-sm cursor-pointer hover:ring-2 hover:ring-offset-1 hover:ring-slate-400 pointer-events-auto`}
                            style={{ left: getDayPosition(dayIndex), width: dayWidth, top: rowTop + 6, height: ROW_HEIGHT - 12, zIndex: 5 }}
                            initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }}
                            transition={{ duration: 0.2, delay: chantierIndex * 0.02 + dayIndex * 0.001 }}
                            onClick={() => handleTaskClick(tasksForDay, chantier.name)}
                            title={tooltipTitle}>
                            {(extraCount > 0 || hasModifNonVue) && (
                              <span
                                className={`absolute inset-0 flex items-center justify-center m-auto rounded-full text-white text-[8px] font-bold leading-none z-10 ${hasModifNonVue ? PASTILLE_MODIF_CLASS : 'bg-slate-800'} ${extraCount > 0 ? 'h-3.5 w-3.5' : 'h-2.5 w-2.5'}`}
                                title={hasModifNonVue ? 'Planning modifié' : undefined}>
                                {extraCount > 0 ? tasksForDay.length : null}
                              </span>
                            )}
                          </motion.div>
                        );
                      })}
                    </React.Fragment>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {selectedTask && (
          <Dialog open={!!selectedTask} onOpenChange={handleCloseDialog}>
            <DialogContent className="sm:max-w-[520px]">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2"><Calendar className="h-5 w-5" />Modifier la tâche</DialogTitle>
              </DialogHeader>
              {dayTasksList.length > 1 && (
                <div className="flex items-center justify-between -mt-2 mb-1">
                  <Button type="button" variant="outline" size="icon" className="h-7 w-7" onClick={handlePrevTask} disabled={dayTaskIndex === 0}>
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <span className="text-xs font-medium text-slate-500">Tâche {dayTaskIndex + 1} / {dayTasksList.length} ce jour-là</span>
                  <Button type="button" variant="outline" size="icon" className="h-7 w-7" onClick={handleNextTask} disabled={dayTaskIndex === dayTasksList.length - 1}>
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              )}
              <div className="space-y-4 py-4">
                <TacheModificationInfo {...modificationsInfo} />
                {selectedTaskAlert && (
                  <div className="p-3 bg-red-50 border-2 border-red-500 rounded-md flex items-start gap-2">
                    <AlertTriangle className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
                    <div className="text-sm text-red-800 font-medium">{selectedTaskAlert.message}</div>
                  </div>
                )}
                <div className="space-y-2 p-3 bg-slate-50 rounded-md border">
                  <div><Label className="text-xs text-slate-500">Nom de la tâche</Label><p className="font-semibold text-slate-900">{selectedTask.nom}</p></div>
                  <div><Label className="text-xs text-slate-500">Chantier (client)</Label><p className="font-medium text-slate-800">{getChantierNom(selectedTask.chantierid)}</p></div>
                  {selectedTask.assignetype === 'soustraitant' && selectedTask.assigneid && (
                    <div><Label className="text-xs text-slate-500">Sous-traitant</Label><p className="font-medium text-orange-700">👷 {getArtisanNom(selectedTask.assigneid)}</p></div>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label htmlFor="datedebut">Date de début <span className="text-red-500">*</span></Label>
                    <Input id="datedebut" type="date" value={formData.datedebut} onChange={(e) => setFormData(prev => ({ ...prev, datedebut: e.target.value }))} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="duree">Durée (jours) <span className="text-red-500">*</span></Label>
                    <Input id="duree" type="number" min="1" value={formData.duree} onChange={(e) => setFormData(prev => ({ ...prev, duree: e.target.value }))} />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="jours_travailles_global">Jours travaillés</Label>
                  <select id="jours_travailles_global" value={formData.jours_travailles}
                    onChange={(e) => setFormData(prev => ({ ...prev, jours_travailles: e.target.value }))}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                    {MODES_JOURS_TRAVAILLES.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
                  </select>
                </div>
                {formData.datedebut && parseInt(formData.duree, 10) > 0 && (
                  <div className="text-sm text-slate-600 bg-blue-50 p-2 rounded">
                    📅 Date de fin calculée : <span className="font-semibold">{format(parseISO(calculateDateFinLogic(formData.datedebut, parseInt(formData.duree, 10), formData.jours_travailles)), 'dd/MM/yyyy', { locale: fr })}</span>
                  </div>
                )}
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={handleCloseDialog} disabled={isSaving}>Annuler</Button>
                <Button onClick={handleSave} disabled={isSaving}>{isSaving ? 'Enregistrement...' : 'Enregistrer'}</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </AnimatePresence>
    </>
  );
}