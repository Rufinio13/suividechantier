import React, { useRef } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { Download, Smartphone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { URL_INSTALLATION } from '@/lib/siteUrl';

/**
 * QR code fixe qui ouvre la page d'installation de l'application.
 * Il est dessiné dans le navigateur : l'adresse n'est envoyée à aucun service externe.
 * Il ne donne accès à aucun compte : il est le même pour tout le monde.
 */
export function QrCodeInstallation({ taille = 168, compact = false }) {
  const canvasRef = useRef(null);

  const telecharger = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement('a');
    a.download = 'qr-code-installation-evabois.png';
    a.href = canvas.toDataURL('image/png');
    a.click();
  };

  return (
    <div className={`flex ${compact ? 'flex-row items-center gap-3' : 'flex-col items-center gap-2'} rounded-md border bg-white p-3`}>
      {/* Canvas affiché en taille réduite mais dessiné en 512 px pour un PNG net à l'impression */}
      <QRCodeCanvas
        ref={canvasRef}
        value={URL_INSTALLATION}
        size={512}
        marginSize={4}
        level="M"
        title="QR code d'installation de l'application"
        style={{ width: taille, height: taille }}
      />
      <div className={compact ? 'flex-1 min-w-0 space-y-1.5' : 'text-center space-y-1.5'}>
        <p className="text-xs text-slate-600 flex items-center gap-1.5 justify-center">
          <Smartphone className="h-3.5 w-3.5 shrink-0" />
          À scanner pour installer l'application sur le téléphone
        </p>
        <Button type="button" variant="outline" size="sm" onClick={telecharger}>
          <Download className="mr-2 h-4 w-4" />
          Télécharger le QR code
        </Button>
      </div>
    </div>
  );
}
