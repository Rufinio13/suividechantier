// Page « Référentiel » (sidebar) : référentiel audit, contrôle qualité, commande et lots.
import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { ClipboardCheck, ShieldCheck, ListChecks, Package } from 'lucide-react';
import { ReferentielAuditEditor } from '@/components/audit/ReferentielAuditEditor.jsx';
import { ReferentielControleQualite } from '@/pages/ReferentielControleQualite.jsx';
import { LotsList } from '@/pages/LotsList.jsx';
import { ReferentielCommande } from '@/pages/ReferentielCommande.jsx';

export const ONGLETS_REFERENTIEL = [
  { value: 'audit', label: 'Audit', icon: ClipboardCheck },
  { value: 'cq', label: 'Contrôle qualité', icon: ShieldCheck },
  { value: 'commande', label: 'Commande', icon: Package },
  { value: 'lots', label: 'Lots', icon: ListChecks },
];

export function Referentiels() {
  const [searchParams, setSearchParams] = useSearchParams();
  const demande = searchParams.get('onglet');
  const onglet = ONGLETS_REFERENTIEL.some((o) => o.value === demande) ? demande : 'audit';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Référentiel</h1>
        <p className="text-muted-foreground">Grille d’audit, modèles de contrôle qualité et de commande, lots de l’agence</p>
      </div>

      <Tabs value={onglet} onValueChange={(v) => setSearchParams({ onglet: v }, { replace: true })}>
        <TabsList>
          {ONGLETS_REFERENTIEL.map(({ value, label, icon: Icon }) => (
            <TabsTrigger key={value} value={value} className="gap-1.5"><Icon className="h-4 w-4" />{label}</TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="audit" className="mt-6"><ReferentielAuditEditor /></TabsContent>
        <TabsContent value="cq" className="mt-6"><ReferentielControleQualite /></TabsContent>
        <TabsContent value="commande" className="mt-6"><ReferentielCommande /></TabsContent>
        <TabsContent value="lots" className="mt-6"><LotsList /></TabsContent>
      </Tabs>
    </div>
  );
}
