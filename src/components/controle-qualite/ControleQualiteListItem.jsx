import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CheckCircle, AlertCircle, HelpCircle, XCircle, CalendarPlus, Edit2 as EditIcon, Trash2, Save, Camera } from 'lucide-react';
import { PointControleFormModal } from '@/components/controle-qualite/PointControleFormModal';
import { ImageUploadCQ } from '@/components/controle-qualite/ImageUploadCQ';
import { MenuActionsCQ } from '@/components/controle-qualite/MenuActionsCQ.jsx';
import { useChantier } from '@/context/ChantierContext';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/lib/supabaseClient';
import { sendNotificationEmail, getArtisanEmailInfo } from '@/lib/sendNotificationEmail';
import { format, parseISO } from 'date-fns';
import { fr } from 'date-fns/locale';
import { StorageImage } from '@/components/StorageImage.jsx';
import { openStorageFile, signFilesForEmail } from '@/lib/storage';

export function PointControleResultatItem({
  point, resultatData, chantierId, modeleId, domaineId, sousCategorieId,
  onResultatChange, onUpdatePointControle, onDeletePointControle, documents = []
}) {
  const [isExpanded, setIsExpanded] = useState(
    resultatData?.resultat === 'NC' || (resultatData?.resultat === 'C' && resultatData?.repriseValidee)
  );
  const [isPointFormModalOpen, setIsPointFormModalOpen] = useState(false);
  // Zone photos libre : ajout de photos quel que soit le résultat (C, NC, SO ou non renseigné)
  const [showPhotos, setShowPhotos] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [emailSent, setEmailSent] = useState(false);

  const { sousTraitants, taches, chantiers } = useChantier();
  const { user } = useAuth();

  const sousTraitantsDuChantier = useMemo(() => {
    const tachesChantier = taches.filter(t => t.chantierid === chantierId && t.assignetype === 'soustraitant');
    const artisanIds = [...new Set(tachesChantier.map(t => t.assigneid))];
    return sousTraitants.filter(st => artisanIds.includes(st.id));
  }, [taches, sousTraitants, chantierId]);

  const resultatOptions = [{ value: 'C', label: 'C' }, { value: 'NC', label: 'NC' }, { value: 'SO', label: 'SO' }];

  const currentData = resultatData || {
    resultat: '', explicationNC: '', photos: [], plans: [],
    dateReprisePrevisionnelle: '', repriseValidee: false, soustraitant_id: '',
  };

  const formatDateTime = (d) => { try { return format(parseISO(d), 'dd/MM/yyyy HH:mm', { locale: fr }); } catch { return 'N/A'; } };
  const formatDateOnly = (d) => { try { return format(parseISO(d), 'dd MMM yyyy', { locale: fr }); } catch { return 'N/A'; } };

  const handleResultatButtonClick = (value) => {
    const newValue = currentData.resultat === value ? '' : value;
    onResultatChange(point.id, newValue, currentData.explicationNC, currentData.photos, currentData.plans, currentData.dateReprisePrevisionnelle, currentData.repriseValidee, currentData.soustraitant_id);
    setIsExpanded(newValue === 'NC' || (newValue === 'C' && currentData.repriseValidee));
    if (newValue !== 'NC') setEmailSent(false);
  };

  const handleChange = (field, value) => {
    const updatedData = { ...currentData, [field]: value };
    onResultatChange(point.id, updatedData.resultat, updatedData.explicationNC, updatedData.photos, updatedData.plans, updatedData.dateReprisePrevisionnelle, updatedData.repriseValidee, updatedData.soustraitant_id);
  };

  // Le détail NC (avec sa section « Photos NC ») est-il affiché pour ce point ?
  const detailNCVisible = currentData.resultat === 'NC' || (currentData.resultat === 'C' && currentData.repriseValidee);
  const nbPhotos = (currentData.photos || []).length;

  // Bouton appareil photo : ouvre le détail NC s'il existe (mêmes photos), sinon la zone photos libre
  const handleCameraClick = () => {
    if (detailNCVisible) setIsExpanded((v) => !v);
    else setShowPhotos((v) => !v);
  };

  const handleDeletePoint = (e) => {
    e.stopPropagation();
    if (window.confirm(`Supprimer "${point.libelle}" ?`)) onDeletePointControle(modeleId, domaineId, sousCategorieId, point.id);
  };

  const handleEnregistrerNC = async () => {
    setIsSending(true);
    try {
      const chantier = chantiers.find(c => c.id === chantierId);
      const chantierNom = chantier?.nomchantier || 'Chantier';
      const { data: expediteur } = await supabase.from('profiles')
        .select('nom, prenom, mail, tel, nomsociete, adresse, ville, code_postal').eq('id', user.id).single();

      if (currentData.soustraitant_id) {
        const artisan = sousTraitants.find(st => st.id === currentData.soustraitant_id);
        const destinataire = await getArtisanEmailInfo(artisan, supabase);

        if (destinataire?.email) {
          await sendNotificationEmail('non_conformite', destinataire.email, {
            artisanPrenom: destinataire.prenom, aCompte: destinataire.aCompte,
            pointControle: point.libelle, chantierNom,
            description: currentData.explicationNC || null,
            photos: await signFilesForEmail(currentData.photos), plans: await signFilesForEmail(currentData.plans),
            dateReprise: currentData.dateReprisePrevisionnelle
              ? format(parseISO(currentData.dateReprisePrevisionnelle), 'dd/MM/yyyy', { locale: fr }) : null,
            expediteur,
          });
        }
      }
      setEmailSent(true);
    } catch (error) {
      console.error('❌ Erreur enregistrement NC:', error);
      alert('Erreur lors de l\'enregistrement.');
    } finally { setIsSending(false); }
  };

  // Bouton Photos : icône sur ordinateur, icône + libellé sur téléphone
  const boutonPhotos = (
    <Button variant="ghost" size="sm" onClick={handleCameraClick}
      title={nbPhotos > 0 ? `${nbPhotos} photo(s) - afficher / ajouter` : 'Ajouter des photos'}
      className={`relative h-8 px-2 ${nbPhotos > 0 ? 'text-blue-600' : 'text-slate-500'} hover:bg-slate-100`}>
      <Camera size={16} />
      <span className="ml-1.5 text-xs md:hidden">Photos</span>
      {nbPhotos > 0 && (
        <span className="absolute -top-1 left-5 md:left-auto md:-right-1 min-w-[16px] h-4 px-1 rounded-full bg-blue-600 text-white text-[10px] leading-4 text-center">{nbPhotos}</span>
      )}
    </Button>
  );

  const menuPoint = (
    <MenuActionsCQ
      titre="Actions sur le point"
      actions={[
        { label: 'Modifier le point', icon: EditIcon, onClick: () => setIsPointFormModalOpen(true) },
        { label: 'Supprimer le point', icon: Trash2, onClick: () => handleDeletePoint({ stopPropagation() {} }), danger: true },
      ]}
    />
  );

  return (
    <motion.div layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="p-3 border rounded-md bg-slate-50 hover:shadow-sm transition-shadow">
      {/* Téléphone : libellé + ⋮, puis C / NC / SO sur toute la largeur, puis Photos.
          Ordinateur : libellé | Photos | C / NC / SO | ⋮ sur une seule ligne. */}
      <div className="flex flex-col md:flex-row md:items-center gap-2">
        <div className="flex items-start gap-1 flex-1 min-w-0">
          <div className="flex-1 min-w-0 pt-1 md:pt-0">
            <p className="text-sm font-medium text-slate-800 leading-snug break-words">{point.libelle}</p>
            {point.description && <p className="text-xs text-slate-500 mt-0.5">{point.description}</p>}
          </div>
          <div className="md:hidden">{menuPoint}</div>
        </div>
        <div className="flex flex-col md:flex-row md:items-center gap-2 md:gap-1.5 flex-shrink-0">
          <div className="hidden md:block">{boutonPhotos}</div>
          <div className="grid grid-cols-3 gap-1.5 md:flex md:items-center">
            {resultatOptions.map(opt => (
              <Button key={opt.value} variant={currentData.resultat === opt.value ? 'default' : 'outline'} size="sm"
                onClick={() => handleResultatButtonClick(opt.value)}
                className={`h-9 md:h-8 md:min-w-[50px] transition-all duration-150 ease-in-out ${currentData.resultat === opt.value
                  ? (opt.value === 'C' ? 'bg-green-500 hover:bg-green-600' : opt.value === 'NC' ? 'bg-red-500 hover:bg-red-600' : 'bg-gray-500 hover:bg-gray-600') + ' text-white'
                  : 'text-slate-700 hover:bg-slate-100'}`}>
                {opt.label}
              </Button>
            ))}
          </div>
          <div className="md:hidden -ml-1">{boutonPhotos}</div>
          <div className="hidden md:block">{menuPoint}</div>
        </div>
      </div>

      <AnimatePresence>
        {showPhotos && !detailNCVisible && (
          <motion.div initial={{ opacity: 0, height: 0, marginTop: 0 }} animate={{ opacity: 1, height: 'auto', marginTop: '0.75rem' }} exit={{ opacity: 0, height: 0, marginTop: 0 }} className="pt-3 border-t border-slate-200">
            <ImageUploadCQ images={currentData.photos || []} onImagesChange={(v) => handleChange('photos', v)} chantierId={chantierId} />
            <p className="text-[11px] text-slate-500 mt-2">Ces photos apparaissent aussi dans l'onglet Photos du chantier.</p>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isExpanded && (currentData.resultat === 'NC' || (currentData.resultat === 'C' && currentData.repriseValidee)) && (
          <motion.div initial={{ opacity: 0, height: 0, marginTop: 0 }} animate={{ opacity: 1, height: 'auto', marginTop: '0.75rem' }} exit={{ opacity: 0, height: 0, marginTop: 0 }} className="space-y-4 pt-3 border-t border-slate-200">
            {currentData.resultat === 'C' && currentData.repriseValidee && (
              <div className="p-3 bg-green-50 border border-green-300 rounded-md">
                <div className="flex items-center gap-2"><CheckCircle className="h-5 w-5 text-green-600" /><p className="text-sm font-semibold text-green-800">✅ Reprise validée - Point passé en Conforme</p></div>
                <p className="text-xs text-green-700 mt-1">L'historique de la non-conformité est conservé ci-dessous.</p>
              </div>
            )}
            {currentData.artisan_repris && (
              <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-md space-y-2">
                <div className="flex items-center gap-2"><CheckCircle className="h-4 w-4 text-yellow-700" /><p className="text-xs font-semibold text-yellow-800">Reprise marquée par l'artisan le {formatDateTime(currentData.artisan_repris_date)}</p></div>
                {currentData.artisan_repris_commentaire && <div><p className="text-xs font-medium text-slate-700">Commentaire :</p><p className="text-sm text-slate-800">{currentData.artisan_repris_commentaire}</p></div>}
                {currentData.artisan_repris_photos?.length > 0 && (
                  <div><p className="text-xs font-medium text-slate-700 mb-1">Photos de reprise :</p>
                    <div className="flex gap-2 flex-wrap">{currentData.artisan_repris_photos.map((photo, i) => <StorageImage key={i} src={photo.url || photo} alt={`Reprise ${i + 1}`} className="h-20 w-20 object-cover rounded border cursor-pointer hover:opacity-80" onClick={() => openStorageFile(photo.url || photo)} />)}</div>
                  </div>
                )}
              </div>
            )}
            <div>
              <Label htmlFor={`explicationNC-${point.id}`} className="text-xs font-medium text-slate-700">Description de la non-conformité</Label>
              <Textarea id={`explicationNC-${point.id}`} value={currentData.explicationNC || ''} onChange={(e) => handleChange('explicationNC', e.target.value)} placeholder="Décrivez la non-conformité..." rows={2} className="mt-1 text-sm" disabled={currentData.resultat === 'C'} />
            </div>
            <div>
              <Label className="text-xs font-medium text-slate-700">Photos NC</Label>
              <ImageUploadCQ images={currentData.photos || []} onImagesChange={(v) => handleChange('photos', v)} chantierId={chantierId} disabled={currentData.resultat === 'C'} />
            </div>
            <div>
              <Label className="text-xs font-medium text-slate-700">Plans annotés</Label>
              <ImageUploadCQ images={currentData.plans || []} onImagesChange={(v) => handleChange('plans', v)} chantierId={chantierId} label="plan" disabled={currentData.resultat === 'C'} />
            </div>
            <div>
              <Label htmlFor={`dateReprisePrevisionnelle-${point.id}`} className="text-xs font-medium text-slate-700 flex items-center">
                <CalendarPlus size={12} className="mr-1.5 text-slate-500" /> Date de reprise au plus tard
              </Label>
              <Input id={`dateReprisePrevisionnelle-${point.id}`} type="date" value={currentData.dateReprisePrevisionnelle || ''} onChange={(e) => handleChange('dateReprisePrevisionnelle', e.target.value)} className="mt-1 text-sm" disabled={currentData.resultat === 'C'} />
            </div>
            <div>
              <Label className="text-xs font-medium text-slate-700">Sous-traitant concerné</Label>
              <Select value={currentData.soustraitant_id || ''} onValueChange={(v) => handleChange('soustraitant_id', v)} disabled={currentData.resultat === 'C'}>
                <SelectTrigger className="mt-1"><SelectValue placeholder="Sélectionner un artisan..." /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="">Aucun</SelectItem>
                  {sousTraitantsDuChantier.map(st => <SelectItem key={st.id} value={st.id}>{st.nomsocieteST || `${st.PrenomST} ${st.nomST}`}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {currentData.date_intervention_artisan && (
              <div className="p-2 bg-blue-50 border border-blue-200 rounded-md">
                <p className="text-xs text-blue-700">📅 <strong>Intervention prévue le :</strong> {formatDateOnly(currentData.date_intervention_artisan)}</p>
              </div>
            )}
            {currentData.resultat === 'NC' && (
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-3 border-t border-slate-200">
                <div className="flex items-center space-x-2 min-w-0">
                  <input type="checkbox" id={`repriseValidee-${point.id}`} checked={currentData.repriseValidee || false}
                    onChange={(e) => {
                      if (e.target.checked) {
                        onResultatChange(point.id, 'C', currentData.explicationNC, currentData.photos, currentData.plans, currentData.dateReprisePrevisionnelle, true, currentData.soustraitant_id);
                      } else { handleChange('repriseValidee', false); }
                    }}
                    className="h-4 w-4 flex-shrink-0 text-primary border-gray-300 rounded focus:ring-primary" />
                  <Label htmlFor={`repriseValidee-${point.id}`} className="text-xs font-medium text-slate-700 cursor-pointer">Reprise validée (passe en Conforme)</Label>
                </div>
                {emailSent ? (
                  <div className="flex items-center gap-1.5 px-3 py-1.5 bg-green-50 border border-green-200 rounded-md self-start sm:self-auto">
                    <CheckCircle className="h-4 w-4 text-green-600 flex-shrink-0" />
                    <span className="text-xs text-green-700 font-medium whitespace-nowrap">
                      {currentData.soustraitant_id ? 'Artisan notifié ✅' : 'NC enregistrée ✅'}
                    </span>
                  </div>
                ) : (
                  <Button onClick={handleEnregistrerNC} disabled={isSending} size="sm"
                    className="text-white border-0 whitespace-nowrap flex-shrink-0 self-start sm:self-auto" style={{ background: '#E05050' }}>
                    <Save className="mr-1.5 h-3.5 w-3.5" />
                    {isSending ? 'Envoi...' : currentData.soustraitant_id ? 'Enregistrer et notifier' : 'Enregistrer'}
                  </Button>
                )}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {isPointFormModalOpen && (
        <PointControleFormModal isOpen={isPointFormModalOpen} onClose={() => setIsPointFormModalOpen(false)}
          point={point} modeleId={modeleId} domaineId={domaineId} sousCategorieId={sousCategorieId}
          onSave={(data) => { onUpdatePointControle(modeleId, domaineId, sousCategorieId, point.id, data); setIsPointFormModalOpen(false); }} />
      )}
    </motion.div>
  );
}