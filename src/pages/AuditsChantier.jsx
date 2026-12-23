// Page « Audit chantier » (sidebar) : tous les audits de l'agence, note de chaque chantier
// et de chaque conducteur de travaux. Les notes sont les moyennes des audits terminés.
// Le référentiel d'audit est dans la page « Référentiel ».
import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ClipboardCheck, HardHat, Building2, ListTodo, Loader2, Settings2, AlertCircle } from 'lucide-react';
import { useChantier } from '@/context/ChantierContext.jsx';
import { useCommentaires } from '@/context/CommentairesContext.jsx';
import { useAuditsChantier } from '@/hooks/useAuditsChantier';
import { useMembresAgence, nomMembre } from '@/hooks/useMembresAgence';
import { moyenneAudits } from '@/lib/grilleAudit';
import { parseTaches } from '@/components/taches/TachesInline.jsx';
import { couleurNote, formatNote, formatDateAudit } from '@/components/audit/auditUtils';

const TOUS = 'tous';
const SANS_CONDUCTEUR = 'sans';

function PastilleNote({ note, petite = false }) {
  return (
    <span className={`inline-block rounded border text-center font-semibold ${petite ? 'px-1.5 py-0.5 text-xs' : 'px-2 py-1 text-sm min-w-[64px]'} ${couleurNote(note)}`}>
      {formatNote(note)}{note != null && <span className="font-normal"> / 20</span>}
    </span>
  );
}

export function AuditsChantier() {
  const navigate = useNavigate();
  const { chantiers = [] } = useChantier();
  const { commentaires = [] } = useCommentaires();
  const { audits, loading, error } = useAuditsChantier();
  const { getMembre } = useMembresAgence();
  const [filtreChantier, setFiltreChantier] = useState(TOUS);
  const [filtreConducteur, setFiltreConducteur] = useState(TOUS);

  const chantierDe = (id) => chantiers.find((c) => c.id === id);
  const ouvrirAudit = (a) => navigate(`/chantiers/${a.chantier_id}?onglet=audit&audit=${a.id}`);

  const termines = useMemo(() => audits.filter((a) => a.statut === 'termine'), [audits]);

  // Actions de chaque audit (notes des commentaires liées à l'audit)
  const actionsParAudit = useMemo(() => {
    const index = {};
    commentaires.filter((c) => c.audit_id).forEach((c) => {
      const lignes = parseTaches(c.texte);
      const e = index[c.audit_id] || (index[c.audit_id] = { total: 0, faites: 0 });
      e.total += lignes.length;
      e.faites += lignes.filter((l) => l.checked).length;
    });
    return index;
  }, [commentaires]);

  const actionsDe = (liste) => liste.reduce((acc, a) => {
    const x = actionsParAudit[a.id];
    if (x) { acc.total += x.total; acc.faites += x.faites; }
    return acc;
  }, { total: 0, faites: 0 });

  const actionsAgence = actionsDe(audits);

  // ===== Note par conducteur (conducteur évalué dans chaque audit) =====
  const parConducteur = useMemo(() => {
    const groupes = {};
    audits.forEach((a) => {
      const cle = a.conducteur_id || SANS_CONDUCTEUR;
      const g = groupes[cle] || (groupes[cle] = { cle, nom: null, audits: [] });
      g.audits.push(a);
      if (!g.nom) g.nom = a.conducteur_id ? (getMembre(a.conducteur_id) ? nomMembre(getMembre(a.conducteur_id)) : a.conducteur_nom) : null;
    });
    return Object.values(groupes)
      .map((g) => {
        const t = g.audits.filter((a) => a.statut === 'termine');
        return {
          ...g,
          nom: g.cle === SANS_CONDUCTEUR ? 'Conducteur non renseigné' : (g.nom || 'Ancien membre'),
          nbTermines: t.length,
          moyenne: moyenneAudits(t),
          nbChantiers: new Set(g.audits.map((a) => a.chantier_id)).size,
          dernier: g.audits[0],
          actions: actionsDe(g.audits),
        };
      })
      .sort((a, b) => (a.cle === SANS_CONDUCTEUR) - (b.cle === SANS_CONDUCTEUR) || (b.moyenne ?? -1) - (a.moyenne ?? -1));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audits, getMembre, actionsParAudit]);

  // ===== Note par chantier (+ chantiers en cours jamais audités) =====
  const parChantier = useMemo(() => {
    const groupes = {};
    audits.forEach((a) => { (groupes[a.chantier_id] || (groupes[a.chantier_id] = [])).push(a); });
    const lignes = Object.entries(groupes).map(([id, liste]) => {
      const c = chantierDe(id);
      const t = liste.filter((a) => a.statut === 'termine');
      return {
        id, chantier: c, nom: c?.nomchantier || 'Chantier supprimé',
        conducteur: c?.conducteur_id ? getMembre(c.conducteur_id) : null,
        nbAudits: liste.length, nbTermines: t.length, moyenne: moyenneAudits(t),
        dernier: liste[0], actions: actionsDe(liste),
      };
    });
    const sansAudit = chantiers
      .filter((c) => c.statut === 'En cours' && !groupes[c.id])
      .map((c) => ({
        id: c.id, chantier: c, nom: c.nomchantier, conducteur: c.conducteur_id ? getMembre(c.conducteur_id) : null,
        nbAudits: 0, nbTermines: 0, moyenne: null, dernier: null, actions: { total: 0, faites: 0 },
      }));
    return [
      ...lignes.sort((a, b) => (a.moyenne ?? 99) - (b.moyenne ?? 99)),
      ...sansAudit.sort((a, b) => a.nom.localeCompare(b.nom)),
    ];
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audits, chantiers, getMembre, actionsParAudit]);

  // ===== Liste filtrée =====
  const auditsFiltres = audits.filter((a) =>
    (filtreChantier === TOUS || a.chantier_id === filtreChantier)
    && (filtreConducteur === TOUS || (a.conducteur_id || SANS_CONDUCTEUR) === filtreConducteur));

  if (loading) {
    return <div className="flex items-center justify-center h-64 text-slate-500"><Loader2 className="h-5 w-5 mr-2 animate-spin" />Chargement des audits…</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Audit chantier</h1>
          <p className="text-muted-foreground">Notes des chantiers et des conducteurs de travaux (moyenne des audits terminés)</p>
        </div>
        <Link to="/referentiels?onglet=audit" className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-primary">
          <Settings2 className="h-4 w-4" />Modifier la grille d’audit
        </Link>
      </div>

      {error && (
        <div className="p-3 rounded-md border border-red-200 bg-red-50 text-sm text-red-700">Impossible de charger les audits : {error.message}</div>
      )}

      {/* Chiffres clés */}
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        <Card><CardContent className="p-4">
          <p className="text-xs text-slate-500">Note moyenne de l’agence</p>
          <div className="mt-1"><PastilleNote note={moyenneAudits(termines)} /></div>
        </CardContent></Card>
        <Card><CardContent className="p-4">
          <p className="text-xs text-slate-500">Audits terminés</p>
          <p className="text-2xl font-bold">{termines.length}</p>
          {audits.length > termines.length && <p className="text-xs text-amber-700">{audits.length - termines.length} en cours</p>}
        </CardContent></Card>
        <Card><CardContent className="p-4">
          <p className="text-xs text-slate-500">Chantiers audités</p>
          <p className="text-2xl font-bold">{new Set(audits.map((a) => a.chantier_id)).size}</p>
          {parChantier.some((l) => l.nbAudits === 0) && (
            <p className="text-xs text-slate-500">{parChantier.filter((l) => l.nbAudits === 0).length} chantier(s) en cours jamais audité(s)</p>
          )}
        </CardContent></Card>
        <Card><CardContent className="p-4">
          <p className="text-xs text-slate-500">Actions des audits</p>
          <p className="text-2xl font-bold">{actionsAgence.faites} / {actionsAgence.total}</p>
          <p className="text-xs text-slate-500">faites</p>
        </CardContent></Card>
      </div>

      {/* Par conducteur */}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-lg flex items-center gap-2"><HardHat className="h-5 w-5 text-primary" />Note par conducteur de travaux</CardTitle></CardHeader>
        <CardContent>
          {parConducteur.length === 0 ? (
            <p className="text-sm text-slate-500 italic">Aucun audit pour le moment.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="text-left text-xs text-slate-500 border-b">
                  <th className="py-2 pr-3 font-medium">Conducteur</th>
                  <th className="py-2 px-3 font-medium">Note</th>
                  <th className="py-2 px-3 font-medium">Audits terminés</th>
                  <th className="py-2 px-3 font-medium">Chantiers</th>
                  <th className="py-2 px-3 font-medium">Dernier audit</th>
                  <th className="py-2 pl-3 font-medium">Actions faites</th>
                </tr></thead>
                <tbody>
                  {parConducteur.map((g) => (
                    <tr key={g.cle} className="border-b last:border-0 hover:bg-slate-50 cursor-pointer" onClick={() => { setFiltreConducteur(g.cle); setFiltreChantier(TOUS); }}
                      title="Voir ses audits dans la liste ci-dessous">
                      <td className={`py-2 pr-3 font-medium ${g.cle === SANS_CONDUCTEUR ? 'text-slate-400 italic' : ''}`}>{g.nom}</td>
                      <td className="py-2 px-3"><PastilleNote note={g.moyenne} /></td>
                      <td className="py-2 px-3">{g.nbTermines}</td>
                      <td className="py-2 px-3">{g.nbChantiers}</td>
                      <td className="py-2 px-3">{g.dernier ? formatDateAudit(g.dernier.date_audit) : '-'}</td>
                      <td className="py-2 pl-3">{g.actions.total ? `${g.actions.faites} / ${g.actions.total}` : '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Par chantier */}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-lg flex items-center gap-2"><Building2 className="h-5 w-5 text-primary" />Note par chantier</CardTitle></CardHeader>
        <CardContent>
          {parChantier.length === 0 ? (
            <p className="text-sm text-slate-500 italic">Aucun chantier audité ni en cours.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="text-left text-xs text-slate-500 border-b">
                  <th className="py-2 pr-3 font-medium">Chantier</th>
                  <th className="py-2 px-3 font-medium">Note</th>
                  <th className="py-2 px-3 font-medium">Conducteur</th>
                  <th className="py-2 px-3 font-medium">Audits</th>
                  <th className="py-2 px-3 font-medium">Dernier audit</th>
                  <th className="py-2 pl-3 font-medium">Actions faites</th>
                </tr></thead>
                <tbody>
                  {parChantier.map((l) => (
                    <tr key={l.id} className="border-b last:border-0 hover:bg-slate-50">
                      <td className="py-2 pr-3 font-medium">
                        {l.chantier ? <Link to={`/chantiers/${l.id}?onglet=audit`} className="hover:text-primary hover:underline">{l.nom}</Link> : <span className="text-slate-400">{l.nom}</span>}
                      </td>
                      <td className="py-2 px-3">
                        {l.nbAudits === 0
                          ? <span className="inline-flex items-center gap-1 text-xs text-amber-700"><AlertCircle className="h-3.5 w-3.5" />Jamais audité</span>
                          : <PastilleNote note={l.moyenne} />}
                      </td>
                      <td className="py-2 px-3">{l.conducteur ? nomMembre(l.conducteur) : <span className="text-slate-400">-</span>}</td>
                      <td className="py-2 px-3">{l.nbTermines}{l.nbAudits > l.nbTermines && <span className="text-xs text-amber-700"> (+{l.nbAudits - l.nbTermines} en cours)</span>}</td>
                      <td className="py-2 px-3">
                        {l.dernier ? <span className="inline-flex items-center gap-2">{formatDateAudit(l.dernier.date_audit)}<PastilleNote note={l.dernier.note_sur_20} petite /></span> : '-'}
                      </td>
                      <td className="py-2 pl-3">{l.actions.total ? `${l.actions.faites} / ${l.actions.total}` : '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Tous les audits */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <CardTitle className="text-lg flex items-center gap-2"><ClipboardCheck className="h-5 w-5 text-primary" />Tous les audits <span className="text-sm font-normal text-slate-500">({auditsFiltres.length})</span></CardTitle>
            <div className="flex flex-col sm:flex-row gap-2">
              <Select value={filtreChantier} onValueChange={setFiltreChantier}>
                <SelectTrigger className="sm:w-56"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={TOUS}>Tous les chantiers</SelectItem>
                  {parChantier.filter((l) => l.nbAudits > 0).map((l) => <SelectItem key={l.id} value={l.id}>{l.nom}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={filtreConducteur} onValueChange={setFiltreConducteur}>
                <SelectTrigger className="sm:w-56"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={TOUS}>Tous les conducteurs</SelectItem>
                  {parConducteur.map((g) => <SelectItem key={g.cle} value={g.cle}>{g.nom}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {auditsFiltres.length === 0 ? (
            <p className="text-sm text-slate-500 italic">Aucun audit.</p>
          ) : (
            <div className="space-y-2">
              {auditsFiltres.map((a) => {
                const act = actionsParAudit[a.id];
                return (
                  <button key={a.id} type="button" onClick={() => ouvrirAudit(a)}
                    className="w-full text-left p-3 rounded-lg border bg-white hover:border-primary/50 hover:shadow-sm transition flex items-center gap-4">
                    <div className={`w-20 flex-shrink-0 px-2 py-1.5 rounded border text-center ${couleurNote(a.note_sur_20)}`}>
                      <p className="text-lg font-bold leading-none">{formatNote(a.note_sur_20)}</p>
                      <p className="text-[10px]">/ 20</p>
                    </div>
                    <div className="flex-1 min-w-0 text-sm">
                      <p className="font-medium text-slate-800 truncate">
                        {chantierDe(a.chantier_id)?.nomchantier || 'Chantier supprimé'} · {formatDateAudit(a.date_audit)}
                        {a.statut === 'brouillon' && <span className="ml-2 text-xs px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">En cours</span>}
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        Conducteur : {a.conducteur_nom || 'non renseigné'} · Par {a.auditeur_nom || '-'} · {a.score ?? 0} / {a.score_max ?? 0} pts
                      </p>
                    </div>
                    {act?.total > 0 && (
                      <span className="hidden sm:inline-flex items-center gap-1 text-xs text-slate-600 flex-shrink-0"><ListTodo className="h-3.5 w-3.5" />{act.faites} / {act.total}</span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
