// Page publique ouverte par le QR code : explique comment installer l'application
import React from 'react';
import { Link } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { LogIn } from 'lucide-react';
import { InstallerAppGuide } from '@/components/InstallerAppGuide.jsx';
import icone from '@/assets/icone-evabois.png';

export function Installer() {
  return (
    <div className="flex justify-center min-h-screen bg-[#f7f4ef] px-4 py-8">
      <Card className="w-full max-w-md h-fit shadow-lg border border-[#e8e2d9]">
        <CardHeader className="items-center text-center">
          <img src={icone} alt="EVAbois" className="h-20 w-20 mb-2" />
          <CardTitle className="text-xl" style={{ color: '#683B11' }}>
            Installer l'application EVAbois
          </CardTitle>
          <CardDescription>
            Ajoutez l'application à l'écran d'accueil de votre téléphone pour l'ouvrir en un geste, en plein écran.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <InstallerAppGuide />
          <Button asChild variant="outline" className="w-full">
            <Link to="/login"><LogIn className="mr-2 h-4 w-4" />Se connecter</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
