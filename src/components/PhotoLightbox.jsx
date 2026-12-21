import React, { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight, Download, ExternalLink } from 'lucide-react';
import { StorageImage } from '@/components/StorageImage.jsx';
import { downloadStorageFile, openStorageFile } from '@/lib/storage';
import { useToast } from '@/components/ui/use-toast';

const urlDe = (p) => (typeof p === 'string' ? p : p?.url);

// Nom de fichier lisible pour le téléchargement
function nomDe(photo, index, prefixe) {
  if (photo?.name) return photo.name;
  const url = urlDe(photo) || '';
  const dernier = decodeURIComponent(url.split('?')[0].split('/').pop() || '');
  if (/\.(jpe?g|png|gif|webp|heic|bmp)$/i.test(dernier)) return dernier;
  return `${prefixe}-${index + 1}.jpg`;
}

/**
 * Visionneuse plein écran : photo en grand, navigation entre les photos, téléchargement.
 * photos : [{ url, name }] ou [string] ; index : photo affichée (null = fermée).
 */
export function PhotoLightbox({ photos = [], index, onIndexChange, onClose, titre = 'Photo', prefixeNom = 'photo' }) {
  const { toast } = useToast();
  const [telechargement, setTelechargement] = useState(false);
  const ouvert = index !== null && index !== undefined && index >= 0 && index < photos.length;
  const photo = ouvert ? photos[index] : null;
  const plusieurs = photos.length > 1;

  const precedente = () => onIndexChange((index - 1 + photos.length) % photos.length);
  const suivante = () => onIndexChange((index + 1) % photos.length);

  useEffect(() => {
    if (!ouvert || !plusieurs) return undefined;
    const touche = (e) => {
      if (e.key === 'ArrowLeft') precedente();
      else if (e.key === 'ArrowRight') suivante();
    };
    window.addEventListener('keydown', touche);
    return () => window.removeEventListener('keydown', touche);
  });

  const telecharger = async () => {
    setTelechargement(true);
    try {
      await downloadStorageFile(urlDe(photo), nomDe(photo, index, prefixeNom));
    } catch (error) {
      console.error('❌ Téléchargement photo :', error);
      toast({ title: 'Erreur', description: 'Impossible de télécharger la photo.', variant: 'destructive' });
    } finally {
      setTelechargement(false);
    }
  };

  return (
    <Dialog open={ouvert} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-5xl w-[95vw] p-3 sm:p-4">
        <DialogTitle className="text-base pr-8">
          {titre}{plusieurs ? ` (${index + 1}/${photos.length})` : ''}
        </DialogTitle>
        <DialogDescription className="sr-only">Photo agrandie</DialogDescription>
        {photo && (
          <div className="relative flex items-center justify-center bg-slate-900/5 rounded">
            <StorageImage
              key={urlDe(photo)}
              src={urlDe(photo)}
              alt={nomDe(photo, index, prefixeNom)}
              className="max-h-[75vh] w-auto max-w-full object-contain rounded"
            />
            {plusieurs && (
              <>
                <button type="button" onClick={precedente} title="Photo précédente"
                  className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-white/80 p-2 shadow hover:bg-white">
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button type="button" onClick={suivante} title="Photo suivante"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-white/80 p-2 shadow hover:bg-white">
                  <ChevronRight className="h-5 w-5" />
                </button>
              </>
            )}
          </div>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={() => openStorageFile(urlDe(photo))}>
            <ExternalLink className="mr-1.5 h-4 w-4" /> Nouvel onglet
          </Button>
          <Button size="sm" onClick={telecharger} disabled={telechargement}>
            <Download className="mr-1.5 h-4 w-4" /> {telechargement ? 'Téléchargement…' : 'Télécharger'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
