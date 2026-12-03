import React, { useState, useEffect, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Briefcase, CheckCircle, Clock, FileText, Download, Trash2, RotateCcw, Plus, Link2, Upload } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { DocumentUploadModal } from './DocumentUploadModal';
import { Button } from '@/components/ui/button';
import { supabase } from '@/lib/supabaseClient';
import { useToast } from '@/components/ui/use-toast';
import { useChantier } from '@/context/ChantierContext';
import { useSousTraitant } from '@/context/SousTraitantContext';
import { getDecennaleValide } from '@/lib/attestations';
import { genererListeEntreprisesPdf } from '@/lib/listeEntreprisesPdf';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';

export function MarchesTravaux({ chantierId }) {
  const { toast } = useToast();
  const { lots = [], sousTraitants = [], chantiers = [], updateChantier } = useChantier();
  const { sousTraitants: artisans = [], attestations = [] } = useSousTraitant();
  const [marches, setMarches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [generationPdf, setGenerationPdf] = useState(false);
  const [voirRetires, setVoirRetires] = useState(false);
  const [documentsMarches, setDocumentsMarches] = useState([]);
  // Lot pour lequel on ajoute un marché oublié ; upload = dépôt d'un nouveau fichier
  const [ajoutPour, setAjoutPour] = useState(null);
  const [uploadPour, setUploadPour] = useState(null);
  const [rattachement, setRattachement] = useState(false);

  // Lots retirés du tableau pour ce chantier (« pas à faire »)
  const lotsRetires = useMemo(() => {
    const chantier = chantiers.find(c => c.id === chantierId);
    return (chantier?.lots_marches_retires || []).map(String);
  }, [chantiers, chantierId]);

  const enregistrerRetires = async (liste, message) => {
    try {
      await updateChantier(chantierId, { lots_marches_retires: liste });
      toast({ title: message });
    } catch (error) {
      console.error('❌ Lots retirés des marchés :', error);
      toast({ title: 'Erreur', description: "Impossible d'enregistrer la modification", variant: 'destructive' });
    }
  };

  const retirerLot = (row) => {
    if (!window.confirm(`Retirer le lot « ${row.lotNom} » des marchés de ce chantier ?\n\nIl reviendra automatiquement si un marché est envoyé pour ce lot.`)) return;
    enregistrerRetires([...new Set([...lotsRetires, String(row.lotId)])], 'Lot retiré des marchés');
  };

  const remettreLot = (lotId) =>
    enregistrerRetires(lotsRetires.filter(id => id !== String(lotId)), 'Lot remis dans les marchés');

  // ✅ PDF « Liste des entreprises » (réception) : uniquement les lots avec un marché envoyé
  const exporterListeEntreprises = async () => {
    // Dernier marché par lot + artisan
    const derniers = new Map();
    for (const m of marches) {
      const cle = `${m.lot_id}|${m.soustraitant_id}`;
      const actuel = derniers.get(cle);
      if (!actuel || (m.date_envoi || '') > (actuel.date_envoi || '')) derniers.set(cle, m);
    }

    const ordreLot = (id) => {
      const i = lots.findIndex(l => l.id === id);
      return i === -1 ? Infinity : i;
    };

    const lignes = [...derniers.values()]
      .sort((a, b) => ordreLot(a.lot_id) - ordreLot(b.lot_id))
      .map((m) => {
        const lot = lots.find(l => l.id === m.lot_id);
        const st = artisans.find(s => s.id === m.soustraitant_id) || {};
        // Décennale valide à la date d'envoi du marché
        const decennale = st.decennale_non_requise
          ? null
          : getDecennaleValide(
              attestations.filter(a => a.soustraitant_id === m.soustraitant_id),
              m.date_envoi ? new Date(m.date_envoi) : new Date()
            );
        return {
          corpsEtat: lot?.nom || lot?.lot || '',
          intervenant: st.nomsocieteST || `${st.PrenomST || ''} ${st.nomST || ''}`.trim(),
          codePostal: st.code_postal || '',
          ville: st.ville || '',
          telephone: st.telephone || '',
          mail: st.email || '',
          assureur: st.decennale_non_requise ? 'Non requise' : (decennale?.assureur || ''),
          police: decennale?.numero_police || '',
        };
      });

    if (lignes.length === 0) {
      toast({ title: 'Aucun marché envoyé', description: 'La liste ne reprend que les lots avec un marché envoyé.' });
      return;
    }

    const chantier = chantiers.find(c => c.id === chantierId);
    setGenerationPdf(true);
    try {
      await genererListeEntreprisesPdf({
        lignes,
        nomFichier: `liste-entreprises-${(chantier?.nomchantier || 'chantier').replace(/[^a-z0-9]/gi, '-')}.pdf`,
      });
    } catch (error) {
      console.error('❌ PDF liste des entreprises :', error);
      toast({ title: 'Erreur', description: 'Impossible de générer le PDF', variant: 'destructive' });
    } finally {
      setGenerationPdf(false);
    }
  };

  // ✅ Charger les marchés de travaux avec les documents
  const fetchMarches = async (silencieux = false) => {
    try {
      if (!silencieux) setLoading(true);
      
      // Récupérer tous les documents de type marche_travaux pour ce chantier
      const { data: documents, error: docError } = await supabase
        .from('documents_chantier')
        .select('*')
        .eq('chantier_id', chantierId)
        .eq('type_document', 'marche_travaux');

      if (docError) throw docError;

      // Récupérer les marchés de travaux
      const { data: marchesData, error: marcheError } = await supabase
        .from('marches_travaux')
        .select('*')
        .eq('chantier_id', chantierId);

      if (marcheError) throw marcheError;

      // Fusionner les données : ajouter les infos du document aux marchés
      const marchesAvecDocs = (marchesData || []).map(marche => {
        const doc = documents?.find(d => d.id === marche.document_id);
        return {
          ...marche,
          signature_date: doc?.signature_artisan_date || null,
          signature_statut: doc?.signature_statut || null,
          nom_fichier: doc?.nom_fichier || null,
        };
      });

      setMarches(marchesAvecDocs);
      setDocumentsMarches(documents || []);
    } catch (error) {
      console.error('Erreur chargement marchés:', error);
      toast({
        title: 'Erreur',
        description: 'Impossible de charger les marchés de travaux',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (chantierId) {
      fetchMarches();
    }
  }, [chantierId]);

  const nomLot = (id) => {
    const l = lots.find(x => x.id === id);
    return l ? (l.nom || l.lot) : null;
  };

  // ✅ Créer une ligne par lot avec les infos du marché (si existe)
  const toutesLignes = useMemo(() => {
    return lots.map(lot => {
      // Trouver le marché correspondant à ce lot
      const marche = marches.find(m => m.lot_id === lot.id);
      
      // Trouver l'artisan si marché existe
      const artisan = marche 
        ? sousTraitants.find(st => st.id === marche.soustraitant_id)
        : null;

      return {
        lotId: lot.id,
        lotNom: lot.nom || lot.lot,
        artisanNom: artisan 
          ? (artisan.nomsocieteST || `${artisan.PrenomST} ${artisan.nomST}`)
          : null,
        dateEnvoi: marche?.date_envoi || null,
        dateSignature: marche?.signature_date || null, // ✅ Depuis documents_chantier
        hasMarche: !!marche,
        estSigne: marche?.signature_statut === 'signe',
        nomFichier: marche?.nom_fichier || null,
        // Autres lots couverts par le même marché (même document)
        autresLots: marche?.document_id
          ? marches.filter(m => m.document_id === marche.document_id && m.lot_id !== lot.id)
              .map(m => nomLot(m.lot_id)).filter(Boolean)
          : [],
      };
    });
  }, [lots, marches, sousTraitants]);

  // Marchés déjà envoyés sur ce chantier (un par document), pour rattacher un lot oublié
  const marchesExistants = useMemo(() => {
    const parDoc = new Map();
    for (const m of marches) {
      if (!m.document_id) continue;
      if (!parDoc.has(m.document_id)) parDoc.set(m.document_id, { ...m, lotsCouverts: [] });
      parDoc.get(m.document_id).lotsCouverts.push(m.lot_id);
    }
    return [...parDoc.values()]
      .map(m => {
        const st = sousTraitants.find(s => s.id === m.soustraitant_id);
        const doc = documentsMarches.find(d => d.id === m.document_id);
        return {
          ...m,
          artisanNom: st ? (st.nomsocieteST || `${st.PrenomST || ''} ${st.nomST || ''}`.trim()) : 'Artisan inconnu',
          nomFichier: doc?.nom_fichier || 'Marché',
          nomsLots: m.lotsCouverts.map(nomLot).filter(Boolean),
        };
      })
      .sort((a, b) => (b.date_envoi || '').localeCompare(a.date_envoi || ''));
  }, [marches, documentsMarches, sousTraitants]);

  // Rattache un lot oublié à un marché déjà envoyé (même document, même artisan, mêmes dates)
  const rattacher = async (marcheSource) => {
    if (!ajoutPour || rattachement) return;
    setRattachement(true);
    try {
      const { error } = await supabase.from('marches_travaux').insert({
        chantier_id: chantierId,
        lot_id: ajoutPour.lotId,
        soustraitant_id: marcheSource.soustraitant_id,
        document_id: marcheSource.document_id,
        date_envoi: marcheSource.date_envoi,
        ...(marcheSource.date_signature ? { date_signature: marcheSource.date_signature } : {}),
      });
      if (error) throw error;
      if (lotsRetires.includes(String(ajoutPour.lotId))) {
        await updateChantier(chantierId, { lots_marches_retires: lotsRetires.filter(id => id !== String(ajoutPour.lotId)) })
          .catch(err => console.error('❌ Remise du lot dans les marchés :', err));
      }
      toast({ title: 'Marché ajouté ✅', description: `${ajoutPour.lotNom} rattaché au marché de ${marcheSource.artisanNom}` });
      setAjoutPour(null);
      fetchMarches(true);
    } catch (error) {
      console.error('❌ Rattachement marché :', error);
      toast({ title: 'Erreur', description: "Impossible d'ajouter le marché à ce lot", variant: 'destructive' });
    } finally {
      setRattachement(false);
    }
  };

  // Une ligne retirée reste visible si un marché a été envoyé pour son lot
  const { tableData, lignesRetirees } = useMemo(() => {
    const estRetire = (row) => !row.hasMarche && lotsRetires.includes(String(row.lotId));
    return {
      tableData: toutesLignes.filter(r => !estRetire(r)),
      lignesRetirees: toutesLignes.filter(estRetire),
    };
  }, [toutesLignes, lotsRetires]);

  // ✅ Statistiques
  const stats = useMemo(() => {
    const total = tableData.length;
    const envoyes = tableData.filter(t => t.hasMarche).length;
    const signes = tableData.filter(t => t.estSigne).length;
    const enAttente = envoyes - signes;

    return { total, envoyes, signes, enAttente };
  }, [tableData]);

  if (loading) {
    return (
      <div className="flex justify-center items-center py-12">
        <p className="text-muted-foreground">Chargement des marchés...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* En-tête avec statistiques */}
      <div>
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-3 mb-4">
          <div>
            <h2 className="text-2xl font-bold mb-2">Marchés de Travaux</h2>
            <p className="text-sm text-muted-foreground">
              Suivi des marchés de travaux par lot
            </p>
          </div>
          <Button variant="outline" onClick={exporterListeEntreprises} disabled={generationPdf || stats.envoyes === 0}>
            <Download className="mr-2 h-4 w-4" />
            {generationPdf ? 'Génération...' : 'Liste des entreprises (PDF)'}
          </Button>
        </div>

        {/* Statistiques sous forme de cartes */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Marchés envoyés</p>
                  <p className="text-2xl font-bold text-blue-600">{stats.envoyes}</p>
                </div>
                <FileText className="h-8 w-8 text-blue-400" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">En attente</p>
                  <p className="text-2xl font-bold text-orange-600">{stats.enAttente}</p>
                </div>
                <Clock className="h-8 w-8 text-orange-400" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Signés</p>
                  <p className="text-2xl font-bold text-green-600">{stats.signes}</p>
                </div>
                <CheckCircle className="h-8 w-8 text-green-400" />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Tableau des marchés */}
      <Card>
        <CardHeader>
          <CardTitle>Détail par lot</CardTitle>
        </CardHeader>
        <CardContent>
          {tableData.length === 0 ? (
            <div className="text-center py-12">
              <Briefcase className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground">
                Aucun lot défini sur ce chantier
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="text-left p-3 font-medium text-sm">Lot</th>
                    <th className="text-left p-3 font-medium text-sm">Artisan</th>
                    <th className="text-left p-3 font-medium text-sm">Date envoi</th>
                    <th className="text-left p-3 font-medium text-sm">Date signature</th>
                    <th className="text-left p-3 font-medium text-sm">Statut</th>
                    <th className="p-3"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {tableData.map(row => (
                    <tr key={row.lotId} className="border-b hover:bg-muted/30 transition">
                      {/* Lot */}
                      <td className="p-3 font-medium">{row.lotNom}</td>

                      {/* Artisan */}
                      <td className="p-3">
                        {row.artisanNom ? (
                          <div>
                            <span className="text-sm">{row.artisanNom}</span>
                            {row.autresLots.length > 0 && (
                              <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1" title={row.nomFichier || undefined}>
                                <Link2 className="h-3 w-3 shrink-0" /> Marché commun avec : {row.autresLots.join(', ')}
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="text-sm text-muted-foreground italic">-</span>
                        )}
                      </td>

                      {/* Date envoi */}
                      <td className="p-3">
                        {row.dateEnvoi ? (
                          <span className="text-sm">
                            {format(new Date(row.dateEnvoi), 'dd/MM/yyyy', { locale: fr })}
                          </span>
                        ) : (
                          <span className="text-sm text-muted-foreground">-</span>
                        )}
                      </td>

                      {/* Date signature */}
                      <td className="p-3">
                        {row.dateSignature ? (
                          <span className="text-sm font-medium text-green-700">
                            {format(new Date(row.dateSignature), 'dd/MM/yyyy', { locale: fr })}
                          </span>
                        ) : (
                          <span className="text-sm text-muted-foreground">-</span>
                        )}
                      </td>

                      {/* Statut */}
                      <td className="p-3">
                        {!row.hasMarche && (
                          <Badge variant="outline" className="bg-gray-50 text-gray-600">
                            Non envoyé
                          </Badge>
                        )}
                        {row.hasMarche && !row.estSigne && (
                          <Badge variant="outline" className="bg-orange-50 text-orange-700 border-orange-200">
                            En attente
                          </Badge>
                        )}
                        {row.estSigne && (
                          <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                            ✓ Signé
                          </Badge>
                        )}
                      </td>

                      {/* Ajouter un marché oublié / retirer le lot (seulement sans marché) */}
                      <td className="p-3 text-right whitespace-nowrap">
                        {!row.hasMarche && (
                          <Button variant="outline" size="sm" className="h-8 mr-1"
                            title="Ajouter le marché de ce lot (oublié à l'envoi ou reçu signé)"
                            onClick={() => setAjoutPour(row)}>
                            <Plus className="h-3.5 w-3.5 sm:mr-1" /><span className="hidden sm:inline">Ajouter le marché</span>
                          </Button>
                        )}
                        {!row.hasMarche && (
                          <Button variant="ghost" size="icon" title="Retirer ce lot (pas à faire sur ce chantier)"
                            onClick={() => retirerLot(row)}
                            className="h-8 w-8 text-slate-400 hover:text-red-600 hover:bg-red-50">
                            <Trash2 size={16} />
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Lots retirés : possibilité de les remettre */}
          {lignesRetirees.length > 0 && (
            <div className="mt-4 pt-3 border-t">
              <button type="button" onClick={() => setVoirRetires(v => !v)}
                className="text-sm text-muted-foreground hover:text-foreground hover:underline underline-offset-2">
                {voirRetires ? 'Masquer' : 'Voir'} les lots retirés ({lignesRetirees.length})
              </button>
              {voirRetires && (
                <ul className="mt-2 space-y-1">
                  {lignesRetirees.map(row => (
                    <li key={row.lotId} className="flex items-center justify-between gap-2 px-3 py-1.5 rounded bg-muted/40">
                      <span className="text-sm text-muted-foreground line-through">{row.lotNom}</span>
                      <Button variant="ghost" size="sm" onClick={() => remettreLot(row.lotId)} className="h-7">
                        <RotateCcw className="mr-1 h-3.5 w-3.5" /> Remettre
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Ajouter le marché d'un lot oublié */}
      <Dialog open={!!ajoutPour} onOpenChange={(open) => { if (!open && !rattachement) setAjoutPour(null); }}>
        <DialogContent className="sm:max-w-[560px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Ajouter le marché · {ajoutPour?.lotNom}</DialogTitle>
            <DialogDescription>
              Rattachez ce lot à un marché déjà envoyé, ou déposez le marché reçu.
            </DialogDescription>
          </DialogHeader>

          {marchesExistants.length > 0 ? (
            <div className="space-y-2">
              <p className="text-sm font-medium">Marchés déjà envoyés sur ce chantier</p>
              <ul className="rounded-md border divide-y">
                {marchesExistants.map(m => (
                  <li key={m.document_id} className="flex items-start gap-3 p-3">
                    <FileText className="h-4 w-4 mt-0.5 shrink-0 text-orange-600" />
                    <div className="flex-1 min-w-0 text-sm">
                      <p className="font-medium">{m.artisanNom}</p>
                      <p className="text-xs text-muted-foreground truncate" title={m.nomFichier}>{m.nomFichier}</p>
                      <p className="text-xs text-muted-foreground">
                        Lots : {m.nomsLots.join(', ') || '-'}
                        {m.date_envoi && <> · envoyé le {format(new Date(m.date_envoi), 'dd/MM/yyyy', { locale: fr })}</>}
                        {m.signature_statut === 'signe' && <span className="text-green-700"> · ✓ signé</span>}
                      </p>
                    </div>
                    <Button size="sm" className="h-8 shrink-0" disabled={rattachement} onClick={() => rattacher(m)}>
                      <Link2 className="mr-1 h-3.5 w-3.5" /> Rattacher
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Aucun marché envoyé sur ce chantier pour le moment.</p>
          )}

          <div className="pt-3 border-t">
            <Button variant="outline" className="w-full" disabled={rattachement}
              onClick={() => { setUploadPour(ajoutPour); setAjoutPour(null); }}>
              <Upload className="mr-2 h-4 w-4" /> Déposer un nouveau marché pour ce lot
            </Button>
            <p className="text-xs text-muted-foreground mt-1.5">
              Pour un marché reçu signé, choisissez « Oui, scan signé » : aucun mail ne sera envoyé.
            </p>
          </div>
        </DialogContent>
      </Dialog>

      <DocumentUploadModal
        isOpen={!!uploadPour}
        onClose={() => setUploadPour(null)}
        chantierId={chantierId}
        onSuccess={() => fetchMarches(true)}
        initialType="marche_travaux"
        initialLotIds={uploadPour ? [uploadPour.lotId] : null}
      />

      {/* Info */}
      <Card className="bg-blue-50 border-blue-200">
        <CardContent className="pt-6">
          <div className="flex items-start gap-3">
            <FileText className="h-5 w-5 text-blue-600 mt-0.5" />
            <div className="text-sm text-blue-900">
              <p className="font-medium mb-1">💡 Comment ça fonctionne ?</p>
              <ul className="space-y-1 text-blue-800">
                <li>• Ajoutez un document de type "Marché de travaux" dans l'onglet Documents</li>
                <li>• Sélectionnez le ou les lots couverts par le marché et l'artisan concerné</li>
                <li>• Le marché apparaîtra automatiquement dans ce tableau avec la date d'envoi</li>
                <li>• Quand l'artisan signera le document, la date de signature sera remplie</li>
                <li>• Un lot oublié à l'envoi : « Ajouter le marché » le rattache à un marché déjà envoyé, ou permet de déposer le marché reçu</li>
                <li>• Un lot pas à faire sur ce chantier se retire avec la poubelle : il revient tout seul si un marché est envoyé pour ce lot</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}