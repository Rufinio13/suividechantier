import React from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Layout } from '@/components/Layout.jsx';
import { LayoutArtisan } from '@/components/LayoutArtisan.jsx';
import { ErrorBoundary } from '@/components/ErrorBoundary.jsx';
import { Dashboard } from '@/pages/Dashboard.jsx';
import { DashboardArtisan } from '@/pages/DashboardArtisan.jsx';
import { MesChantiersArtisan } from '@/pages/artisan/MesChantiersArtisan.jsx';
import { ChantierDetailsArtisan } from '@/pages/artisan/ChantierDetailsArtisan.jsx';
import { SAVArtisanList } from '@/pages/artisan/SAVArtisanList.jsx';
import { SAVArtisanDetails } from '@/pages/artisan/SAVArtisanDetails.jsx';
import { ChantiersList } from '@/pages/ChantiersList.jsx';
import { ChantierDetails } from '@/pages/ChantierDetails.jsx';
import { Planning } from '@/pages/Planning.jsx';
import { SousTraitantsList } from '@/pages/SousTraitantsList.jsx';
import { SousTraitantDetails } from '@/pages/SousTraitantDetails.jsx';
import { FournisseursList } from '@/pages/FournisseursList.jsx';
import { ControlQualite } from '@/pages/ControlQualite.jsx';
import { CompteRendu } from '@/pages/CompteRendu.jsx';
import { SAVList } from '@/pages/SAVList.jsx';
import { AuditsChantier } from '@/pages/AuditsChantier.jsx';
import { Referentiels } from '@/pages/Referentiels.jsx';
import { Commandes } from '@/pages/Commandes.jsx';
import { AppProvider } from '@/context/AppProvider.jsx';
import { ApercuArtisan } from '@/pages/ApercuArtisan.jsx';
import { Login } from '@/pages/Login.jsx';
import { ResetPassword } from '@/pages/ResetPassword.jsx';
import { SetPassword } from '@/pages/SetPassword.jsx';
import { ActiverCompte } from '@/pages/ActiverCompte.jsx';
import { Installer } from '@/pages/Installer.jsx';
import { useAuth } from '@/hooks/useAuth.jsx';
import { MonCompte } from '@/pages/MonCompte.jsx';
import { BureauEtudes } from '@/pages/BureauEtudes.jsx';

// Compte désactivé par le gérant : déconnexion immédiate
function CompteDesactive() {
  const { signOut } = useAuth();
  React.useEffect(() => { signOut(); }, []);
  return <Navigate to="/login?desactive=1" replace />;
}

export function PrivateRoute({ children }) {
  const { user, profile, loading } = useAuth();
  const location = useLocation();

  // ✅ Ne jamais rediriger si on est sur /set-password ou /reset-password
  // Ces pages gèrent leur propre auth via le token dans le hash
  if (location.pathname === '/set-password' || location.pathname === '/reset-password') {
    return children;
  }

  if (loading) {
    return (
      <div className="flex justify-center items-center h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Chargement...</p>
        </div>
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;

  if (profile?.actif === false) return <CompteDesactive />;

  const currentPath = location.pathname;

  if (profile?.user_type === 'artisan') {
    if (!currentPath.startsWith('/artisan')) {
      return <Navigate to="/artisan" replace />;
    }
  } else if (profile?.user_type === 'constructeur') {
    if (currentPath.startsWith('/artisan')) {
      return <Navigate to="/" replace />;
    }
  }

  return children;
}

function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <Routes>
          {/* ✅ Routes publiques — accessibles sans authentification */}
          <Route path="/login" element={<Login />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/set-password" element={<SetPassword />} />
          <Route path="/activer-compte" element={<ActiverCompte />} />
          <Route path="/installer" element={<Installer />} />

          <Route
            path="/"
            element={
              <PrivateRoute>
                <Layout />
              </PrivateRoute>
            }
          >
            <Route index element={<Dashboard />} />
            <Route path="chantiers" element={<ChantiersList />} />
            <Route path="chantiers/:id" element={<ChantierDetails />} />
            <Route path="chantiers/:id/planning" element={<Planning />} />
            <Route path="chantiers/:id/controle-qualite" element={<ControlQualite />} />
            <Route path="chantiers/:id/compte-rendu" element={<CompteRendu />} />
            <Route path="chantiers/:id/commandes" element={<Commandes />} />
            <Route path="referentiels" element={<Referentiels />} />
            {/* Anciennes adresses : regroupées dans la page Référentiel */}
            <Route path="referentiel-cq" element={<Navigate to="/referentiels?onglet=cq" replace />} />
            <Route path="audits" element={<AuditsChantier />} />
            <Route path="referentiel-commande" element={<Navigate to="/referentiels?onglet=commande" replace />} />
            <Route path="lots" element={<Navigate to="/referentiels?onglet=lots" replace />} />
            <Route path="sous-traitants" element={<SousTraitantsList />} />
            <Route path="sous-traitants/:id" element={<SousTraitantDetails />} />
            <Route path="fournisseurs" element={<FournisseursList />} />
            <Route path="sav" element={<SAVList />} />
            <Route path="bureau-etudes" element={<BureauEtudes />} />
            <Route path="mon-compte" element={<MonCompte />} />
          </Route>

          <Route
            path="/artisan"
            element={
              <PrivateRoute>
                <LayoutArtisan />
              </PrivateRoute>
            }
          >
            <Route index element={<DashboardArtisan />} />
            <Route path="chantiers" element={<MesChantiersArtisan />} />
            <Route path="chantiers/:id" element={<ChantierDetailsArtisan />} />
            <Route path="sav" element={<SAVArtisanList />} />
            <Route path="sav/:id" element={<SAVArtisanDetails />} />
            <Route path="mon-compte" element={<MonCompte />} />
          </Route>

          {/* ✅ Aperçu agence de l'espace d'un artisan (lecture + actions, sans se connecter avec son compte) */}
          <Route
            path="/apercu-artisan/:artisanId"
            element={
              <PrivateRoute>
                <ApercuArtisan />
              </PrivateRoute>
            }
          >
            <Route index element={<DashboardArtisan />} />
            <Route path="chantiers" element={<MesChantiersArtisan />} />
            <Route path="chantiers/:id" element={<ChantierDetailsArtisan />} />
            <Route path="sav" element={<SAVArtisanList />} />
            <Route path="sav/:id" element={<SAVArtisanDetails />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppProvider>
    </ErrorBoundary>
  );
}

export default App;