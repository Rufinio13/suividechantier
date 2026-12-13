import React from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Edit, HardHat, Mail, Phone, Truck } from "lucide-react";
import { cn } from "@/lib/utils";

/** Liste des sociétés (sous-traitants ou fournisseurs) du lot. */
function ListeSocietes({ titre, icone: Icone, societes, vide, onOuvrir }) {
  return (
    <section className="min-w-0">
      <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold">
        <Icone className="h-4 w-4 text-muted-foreground" />
        {titre}
        <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-medium">{societes.length}</span>
      </h3>
      {societes.length === 0 ? (
        <p className="rounded-md border border-dashed px-3 py-4 text-center text-sm text-muted-foreground">{vide}</p>
      ) : (
        <ul className="space-y-2">
          {societes.map((s) => (
            <li key={s.id} className={cn("rounded-lg border px-3 py-2", s.inactif && "opacity-60")}>
              {onOuvrir ? (
                <button
                  type="button"
                  onClick={() => onOuvrir(s)}
                  className="text-left font-medium hover:underline hover:text-primary"
                >
                  {s.nom}
                </button>
              ) : (
                <div className="font-medium">{s.nom}</div>
              )}
              {s.contact && <div className="text-xs text-muted-foreground">{s.contact}</div>}
              {s.inactif && <div className="text-xs italic text-muted-foreground">Ne travaille plus avec nous</div>}
              {(s.telephone || s.email) && (
                <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-xs">
                  {s.telephone && (
                    <a href={`tel:${s.telephone.replace(/\s/g, "")}`} className="inline-flex items-center gap-1 hover:underline">
                      <Phone className="h-3 w-3" /> {s.telephone}
                    </a>
                  )}
                  {s.email && (
                    <a href={`mailto:${s.email}`} className="inline-flex min-w-0 items-center gap-1 hover:underline">
                      <Mail className="h-3 w-3 flex-shrink-0" /> <span className="truncate">{s.email}</span>
                    </a>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/**
 * Fiche d'un lot : sous-traitants et fournisseurs qui y sont affectés.
 * lot : lot enrichi de `artisans` et `fournisseurs`
 */
export function LotDetailDialog({ lot, onClose, onModifier, onOuvrirArtisan }) {
  return (
    <Dialog open={!!lot} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[760px] p-0">
        {lot && (
          <>
            <DialogHeader className="p-6 pb-2">
              <div className="flex items-start justify-between gap-4 pr-6">
                <div className="min-w-0">
                  <DialogTitle className="text-xl">{lot.lot}</DialogTitle>
                  {lot.description && (
                    <DialogDescription className="mt-1 whitespace-pre-line">{lot.description}</DialogDescription>
                  )}
                </div>
                <Button size="sm" variant="outline" onClick={() => onModifier(lot)}>
                  <Edit className="mr-1.5 h-4 w-4" /> Modifier
                </Button>
              </div>
            </DialogHeader>
            <div className="grid max-h-[70vh] gap-6 overflow-y-auto p-6 pt-2 md:grid-cols-2">
              <ListeSocietes
                titre="Sous-traitants"
                icone={HardHat}
                societes={lot.artisans}
                vide="Aucun sous-traitant affecté à ce lot"
                onOuvrir={onOuvrirArtisan}
              />
              <ListeSocietes
                titre="Fournisseurs"
                icone={Truck}
                societes={lot.fournisseurs}
                vide="Aucun fournisseur affecté à ce lot"
              />
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
