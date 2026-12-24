import React, { useEffect, useState } from 'react';
import { CheckCircle, Download, MoreVertical, Share, PlusSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  detecterSysteme, estAppInstallee, invitationInstallation, lancerInstallation, suivreInvitation,
} from '@/lib/installPwa';

const ETAPES = {
  ios: {
    titre: 'Sur iPhone',
    note: 'Ouvrez cette page avec Safari de préférence, pas dans l’aperçu intégré à WhatsApp ou aux SMS.',
    etapes: [
      <>Touchez le bouton <strong>Partager</strong> <Share className="inline h-4 w-4 -mt-0.5" /> en bas de l'écran.</>,
      <>Faites défiler et choisissez <strong>« Sur l'écran d'accueil »</strong> <PlusSquare className="inline h-4 w-4 -mt-0.5" />.</>,
      <>Touchez <strong>Ajouter</strong> en haut à droite.</>,
      <>L'icône <strong>EVAbois</strong> apparaît sur l'écran d'accueil : ouvrez l'application depuis cette icône.</>,
    ],
  },
  android: {
    titre: 'Sur Android',
    note: 'Ouvrez cette page avec Chrome.',
    etapes: [
      <>Touchez le menu <MoreVertical className="inline h-4 w-4 -mt-0.5" /> en haut à droite.</>,
      <>Choisissez <strong>« Installer l'application »</strong> (ou <strong>« Ajouter à l'écran d'accueil »</strong>).</>,
      <>Confirmez avec <strong>Installer</strong>.</>,
      <>L'icône <strong>EVAbois</strong> apparaît sur l'écran d'accueil : ouvrez l'application depuis cette icône.</>,
    ],
  },
};

function BlocEtapes({ systeme, misEnAvant }) {
  const { titre, note, etapes } = ETAPES[systeme];
  return (
    <div className={`rounded-lg border p-4 ${misEnAvant ? 'border-[#9FC760] bg-[#9FC760]/10' : 'bg-white'}`}>
      <p className="font-semibold text-sm mb-1" style={{ color: '#683B11' }}>{titre}</p>
      <p className="text-xs text-slate-500 mb-3">{note}</p>
      <ol className="space-y-2 text-sm text-slate-700">
        {etapes.map((etape, i) => (
          <li key={i} className="flex gap-2">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold">{i + 1}</span>
            <span>{etape}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Explique comment ajouter l'application à l'écran d'accueil (iPhone et Android). */
export function InstallerAppGuide() {
  const [systeme] = useState(detecterSysteme);
  const [installee, setInstallee] = useState(estAppInstallee);
  const [invitation, setInvitation] = useState(invitationInstallation);

  useEffect(() => suivreInvitation(setInvitation), []);

  const installer = async () => {
    if (await lancerInstallation()) setInstallee(true);
  };

  if (installee) {
    return (
      <div className="rounded-lg border border-green-200 bg-green-50 p-4 flex items-center gap-2 text-sm text-green-800">
        <CheckCircle className="h-5 w-5 shrink-0 text-green-600" />
        L'application est installée sur cet appareil.
      </div>
    );
  }

  // Le système détecté en premier ; sur ordinateur, les deux
  const ordre = systeme === 'android' ? ['android', 'ios'] : ['ios', 'android'];

  return (
    <div className="space-y-3">
      {invitation && (
        <Button type="button" onClick={installer} className="w-full text-white border-0" style={{ background: '#9FC760' }}>
          <Download className="mr-2 h-4 w-4" />
          Installer l'application
        </Button>
      )}
      {ordre.map((s) => (
        <BlocEtapes key={s} systeme={s} misEnAvant={s === systeme} />
      ))}
    </div>
  );
}
