import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/use-toast';
import { supabase } from '@/lib/supabaseClient';
import { useAuth } from '@/hooks/useAuth';
import { User, Mail, Phone, MapPin, Lock, Save, Loader2, Briefcase } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { POSTES } from '@/lib/postes';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { EquipeAgence } from '@/components/compte/EquipeAgence';
import { Building2, Smartphone } from 'lucide-react';
import { QrCodeInstallation } from '@/components/QrCodeInstallation.jsx';

export function MonCompte() {
  const { toast } = useToast();
  const { user, refreshProfile } = useAuth();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [userType, setUserType] = useState(null); // ✅ pour savoir si artisan ou constructeur
  const [posteEnregistre, setPosteEnregistre] = useState(''); // poste en base (le gérant voit l'onglet Agence)
  const [societeAGerant, setSocieteAGerant] = useState(true);

  const [profile, setProfile] = useState({
    nom: '',
    prenom: '',
    mail: '',
    tel: '',
    nomsociete: '',
    adresse: '',
    ville: '',
    code_postal: '',
    poste: '',
  });

  const [passwords, setPasswords] = useState({
    newPassword: '',
    confirmPassword: '',
  });

  // ✅ Charger le profil
  useEffect(() => {
    const loadProfile = async () => {
      if (!user?.id) return;
      try {
        setLoading(true);
        const { data, error } = await supabase
          .from('profiles')
          .select('nom, prenom, mail, tel, nomsociete, adresse, ville, code_postal, user_type, poste')
          .eq('id', user.id)
          .single();

        if (error) throw error;
        if (data) {
          setUserType(data.user_type);
          setPosteEnregistre(data.poste || '');
          if (data.user_type === 'constructeur') {
            const { data: aGerant } = await supabase.rpc('societe_a_un_gerant');
            setSocieteAGerant(aGerant !== false);
          }
          setProfile({
            nom: data.nom || '',
            prenom: data.prenom || '',
            mail: data.mail || '',
            tel: data.tel || '',
            nomsociete: data.nomsociete || '',
            adresse: data.adresse || '',
            ville: data.ville || '',
            code_postal: data.code_postal || '',
            poste: data.poste || '',
          });
        }
      } catch (error) {
        console.error('Erreur chargement profil:', error);
        toast({ title: 'Erreur', description: 'Impossible de charger le profil', variant: 'destructive' });
      } finally {
        setLoading(false);
      }
    };

    loadProfile();
  }, [user]);

  // ✅ Sauvegarder le profil
  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      // ✅ nomsociete et user_type ne sont jamais envoyés : verrouillés en base
      // (la société sert au cloisonnement des données entre sociétés)
      const updatePayload = userType === 'artisan'
        ? {
            nom: profile.nom,
            prenom: profile.prenom,
            mail: profile.mail,
            tel: profile.tel,
            adresse: profile.adresse,
            ville: profile.ville,
            code_postal: profile.code_postal,
            // ✅ nomsociete intentionnellement absent
          }
        : {
            nom: profile.nom,
            prenom: profile.prenom,
            mail: profile.mail,
            tel: profile.tel,
            adresse: profile.adresse,
            ville: profile.ville,
            code_postal: profile.code_postal,
            // ✅ Le rôle est défini par le gérant (onglet Agence) ; envoyé seulement
            // quand la société n'a pas encore de gérant (contrôlé en base)
            ...(!societeAGerant ? { poste: profile.poste || null } : {}),
          };

      const { error } = await supabase
        .from('profiles')
        .update(updatePayload)
        .eq('id', user.id);

      if (error) throw error;

      if (updatePayload.poste !== undefined) {
        setPosteEnregistre(updatePayload.poste || '');
        if (updatePayload.poste === 'gerant') setSocieteAGerant(true);
      }
      refreshProfile?.();
      toast({ title: 'Profil mis à jour ✅', description: 'Vos informations ont été sauvegardées' });
    } catch (error) {
      console.error('Erreur sauvegarde profil:', error);
      toast({
        title: 'Erreur',
        description: error.code === '42501' ? error.message : 'Impossible de sauvegarder le profil',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  // ✅ Changer le mot de passe
  const handleChangePassword = async (e) => {
    e.preventDefault();

    if (passwords.newPassword.length < 6) {
      toast({ title: 'Erreur', description: 'Le mot de passe doit contenir au moins 6 caractères', variant: 'destructive' });
      return;
    }

    if (passwords.newPassword !== passwords.confirmPassword) {
      toast({ title: 'Erreur', description: 'Les mots de passe ne correspondent pas', variant: 'destructive' });
      return;
    }

    setChangingPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: passwords.newPassword });
      if (error) throw error;

      toast({ title: 'Mot de passe modifié ✅', description: 'Votre mot de passe a été mis à jour' });
      setPasswords({ newPassword: '', confirmPassword: '' });
    } catch (error) {
      console.error('Erreur changement mot de passe:', error);
      toast({ title: 'Erreur', description: 'Impossible de modifier le mot de passe', variant: 'destructive' });
    } finally {
      setChangingPassword(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#9FC760] mx-auto mb-3"></div>
          <p style={{ color: '#A3806D' }}>Chargement...</p>
        </div>
      </div>
    );
  }

  const estGerant = userType === 'constructeur' && posteEnregistre === 'gerant';

  const header = (
    <div>
      <h1 className="text-2xl font-bold tracking-tight" style={{ color: '#683B11' }}>
        Mon compte
      </h1>
      <p className="text-sm mt-1" style={{ color: '#A3806D' }}>
        {estGerant
          ? 'Gérez votre profil, votre équipe et ses accès'
          : 'Gérez vos informations personnelles et votre mot de passe'}
      </p>
    </div>
  );

  const contenuProfil = (
    <div className="space-y-6 max-w-2xl">
      {/* ─── INFORMATIONS PERSONNELLES ─────────────────────────────────────── */}
      <Card className="border border-[#e8e2d9] shadow-sm bg-white">
        <CardHeader>
          <CardTitle className="text-base font-bold uppercase tracking-wide flex items-center gap-2"
            style={{ color: '#683B11' }}>
            <User className="h-4 w-4" style={{ color: '#F8B45B' }} />
            Informations personnelles
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveProfile} className="space-y-4">

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="prenom">Prénom</Label>
                <Input id="prenom" value={profile.prenom}
                  onChange={(e) => setProfile(p => ({ ...p, prenom: e.target.value }))}
                  placeholder="Votre prénom" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="nom">Nom</Label>
                <Input id="nom" value={profile.nom}
                  onChange={(e) => setProfile(p => ({ ...p, nom: e.target.value }))}
                  placeholder="Votre nom" />
              </div>
            </div>

            {/* ✅ Société en lecture seule pour tous (verrouillée en base) */}
            <div className="space-y-2">
              <Label htmlFor="nomsociete">Société</Label>
              <Input
                id="nomsociete"
                value={profile.nomsociete}
                disabled
                className="bg-slate-50 text-slate-500 cursor-not-allowed"
              />
              <p className="text-xs text-muted-foreground">
                {userType === 'artisan'
                  ? 'La société est gérée par votre constructeur.'
                  : 'Pour renommer la société, contactez l\'administrateur de l\'application.'}
              </p>
            </div>

            {userType === 'constructeur' && (
              <div className="space-y-2">
                <Label htmlFor="poste" className="flex items-center gap-1">
                  <Briefcase className="h-3 w-3" /> Poste
                </Label>
                {societeAGerant ? (
                  <>
                    <Input id="poste" disabled className="bg-slate-50 text-slate-500 cursor-not-allowed"
                      value={POSTES.find(p => p.value === profile.poste)?.label || 'Non défini'} />
                    <p className="text-xs text-muted-foreground">
                      {posteEnregistre === 'gerant'
                        ? 'Les rôles de l\'équipe se gèrent dans l\'onglet « Agence ».'
                        : 'Votre rôle est défini par le gérant de la société.'}
                    </p>
                  </>
                ) : (
                  <>
                    <Select value={profile.poste} onValueChange={(v) => setProfile(p => ({ ...p, poste: v }))}>
                      <SelectTrigger id="poste">
                        <SelectValue placeholder="Sélectionnez votre poste" />
                      </SelectTrigger>
                      <SelectContent>
                        {POSTES.map(p => (
                          <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground">
                      La société n'a pas encore de gérant. Le gérant gère ensuite l'équipe, les rôles et les accès.
                    </p>
                  </>
                )}
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="mail" className="flex items-center gap-1">
                <Mail className="h-3 w-3" /> Email
              </Label>
              <Input id="mail" type="email" value={profile.mail}
                onChange={(e) => setProfile(p => ({ ...p, mail: e.target.value }))}
                placeholder="votre@email.fr" />
            </div>

            <div className="space-y-2">
              <Label htmlFor="tel" className="flex items-center gap-1">
                <Phone className="h-3 w-3" /> Téléphone
              </Label>
              <Input id="tel" value={profile.tel}
                onChange={(e) => setProfile(p => ({ ...p, tel: e.target.value }))}
                placeholder="06 XX XX XX XX" />
            </div>

            <div className="space-y-2">
              <Label htmlFor="adresse" className="flex items-center gap-1">
                <MapPin className="h-3 w-3" /> Adresse
              </Label>
              <Input id="adresse" value={profile.adresse}
                onChange={(e) => setProfile(p => ({ ...p, adresse: e.target.value }))}
                placeholder="Rue, numéro..." />
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="code_postal">Code postal</Label>
                <Input id="code_postal" value={profile.code_postal}
                  onChange={(e) => setProfile(p => ({ ...p, code_postal: e.target.value }))}
                  placeholder="13450" />
              </div>
              <div className="col-span-2 space-y-2">
                <Label htmlFor="ville">Ville</Label>
                <Input id="ville" value={profile.ville}
                  onChange={(e) => setProfile(p => ({ ...p, ville: e.target.value }))}
                  placeholder="Grans" />
              </div>
            </div>

            <div className="pt-2">
              <Button type="submit" disabled={saving}
                className="text-white border-0" style={{ background: '#9FC760' }}>
                {saving ? (
                  <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Sauvegarde...</>
                ) : (
                  <><Save className="mr-2 h-4 w-4" /> Sauvegarder</>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* ─── CHANGER MOT DE PASSE ──────────────────────────────────────────── */}
      <Card className="border border-[#e8e2d9] shadow-sm bg-white">
        <CardHeader>
          <CardTitle className="text-base font-bold uppercase tracking-wide flex items-center gap-2"
            style={{ color: '#683B11' }}>
            <Lock className="h-4 w-4" style={{ color: '#F8B45B' }} />
            Changer le mot de passe
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleChangePassword} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="newPassword">Nouveau mot de passe</Label>
              <Input id="newPassword" type="password"
                value={passwords.newPassword}
                onChange={(e) => setPasswords(p => ({ ...p, newPassword: e.target.value }))}
                placeholder="Minimum 6 caractères" minLength={6} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirmPassword">Confirmer le mot de passe</Label>
              <Input id="confirmPassword" type="password"
                value={passwords.confirmPassword}
                onChange={(e) => setPasswords(p => ({ ...p, confirmPassword: e.target.value }))}
                placeholder="Retapez le nouveau mot de passe" minLength={6} />
            </div>
            <div className="pt-2">
              <Button type="submit" disabled={changingPassword || !passwords.newPassword}
                variant="outline"
                className="border-[#e8e2d9] hover:bg-[#f7f4ef]"
                style={{ color: '#683B11' }}>
                {changingPassword ? (
                  <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Modification...</>
                ) : (
                  <><Lock className="mr-2 h-4 w-4" /> Modifier le mot de passe</>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* ─── INSTALLER L'APPLICATION ───────────────────────────────────────── */}
      <Card className="border border-[#e8e2d9] shadow-sm bg-white">
        <CardHeader>
          <CardTitle className="text-base font-bold uppercase tracking-wide flex items-center gap-2"
            style={{ color: '#683B11' }}>
            <Smartphone className="h-4 w-4" style={{ color: '#F8B45B' }} />
            Installer l'application
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-slate-600">
            Ce QR code est le même pour tout le monde : il ouvre la page qui explique comment ajouter l'application
            à l'écran d'accueil du téléphone. Il ne donne accès à aucun compte, vous pouvez l'imprimer et l'afficher.
          </p>
          <div className="flex justify-center sm:justify-start">
            <QrCodeInstallation taille={168} />
          </div>
        </CardContent>
      </Card>
    </div>
  );

  if (!estGerant) {
    return (
      <div className="space-y-6 max-w-2xl">
        {header}
        {contenuProfil}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {header}
      <Tabs defaultValue="profil">
        <TabsList>
          <TabsTrigger value="profil" className="gap-1.5"><User className="h-4 w-4" />Profil</TabsTrigger>
          <TabsTrigger value="agence" className="gap-1.5"><Building2 className="h-4 w-4" />Agence</TabsTrigger>
        </TabsList>
        <TabsContent value="profil" className="mt-4">{contenuProfil}</TabsContent>
        <TabsContent value="agence" className="mt-4 max-w-5xl">
          <EquipeAgence currentUserId={user?.id} />
        </TabsContent>
      </Tabs>
    </div>
  );
}