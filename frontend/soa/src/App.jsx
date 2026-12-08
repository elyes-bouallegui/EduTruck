import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  Outlet,
  useNavigate,
} from "react-router-dom";

import Register from "./pages/Etudiant/Inscription";
import Login from "./pages/Etudiant/Connexion";
import ForgotPassword from "./pages/Etudiant/MotDePasseOublie";
import ResetPassword from "./pages/Etudiant/ReinitialiserMotDePasse";
import PortalLogin from "./pages/Enseignant/ConnexionPortail";

import AdminTeachers from "./pages/Administrateur/EnseignantsAdmin";
import AdminDashboard from "./pages/Administrateur/TableauDeBordAdmin";
import AdminParametres from "./pages/Administrateur/ParametresAdmin";
import ProfilePage from "./pages/Etudiant/PageProfil";
import ProfileDemo from "./pages/Etudiant/DemoProfil";
import MatieresDesign from "./pages/Administrateur/GestionMatieres";
import ValidationsNotes from "./pages/Administrateur/ValidationsNotes";
import StudentRequests from "./pages/Administrateur/DemandesEtudiants";
import AdminHeader from "./pages/Administrateur/EnTeteAdmin";
import { AdminProvider } from "./pages/Administrateur/ContexteAdmin";
import { useAdminPrefs } from "./pages/Administrateur/stockagePrefsAdmin";
import "./pages/Administrateur/ThemeAdmin.css";

import Dashboard from "./pages/Etudiant/TableauDeBord";
import MesNotes from "./pages/Etudiant/MesNotes";
import Bulletins from "./pages/Etudiant/Bulletins";
import Messagerie from "./pages/Etudiant/Messagerie";
import UniversityInfo from "./pages/Etudiant/InformationsUniversite";
import Parametres from "./pages/Etudiant/Parametres";
import { saveProfile } from "./pages/Etudiant/utils/stockageProfil";
import { demandeDe, STATUT } from "./pages/Etudiant/utils/demandesUniversite";
import "./pages/Etudiant/utils/stockageTheme"; // applique le thème choisi (clair / sombre) dès le démarrage
import Home from "./Accueil";

/* Espace enseignant */
import EnseignantLayout from "./pages/Enseignant/dash/MiseEnPageEnseignant";
import DashboardEnseignant from "./pages/Enseignant/TableauDeBordEnseignant";
import NotesEnseignant from "./pages/Enseignant/NotesEnseignant";
import MessagesEnseignant from "./pages/Enseignant/MessagesEnseignant";
import ParametresEnseignant from "./pages/Enseignant/ParametresEnseignant";

import { definirSpecialites } from "./clientMatiere";

import {
  creerCompte,
  seConnecter,
  motDePasseOublie,
  reinitialiserMotDePasse,
  changerMotDePasse,
  creerUtilisateur,
  listerUtilisateurs,
  reinitialiserMotDePasseUtilisateur,
  modifierActivation,
  getJeton,
  getRole,
  getNomAffiche,
  seDeconnecter,
} from "./clientEsb";

const adminApi = {
  listerUtilisateurs,
  creerUtilisateur,
  reinitialiserMotDePasseUtilisateur,
  modifierActivation,
  definirSpecialites,
};

function StudentLoginPage() {
  const navigate = useNavigate();

  return (
    <Login
      onSubmit={async ({ email, motDePasse, remember }) => {
        const result = await seConnecter(
          email,
          motDePasse,
          remember,
          "etudiant",
        );

        // Identifie l'étudiant pour le suivi de sa demande « Informations université »
        saveProfile({ email });

        // Pas de demande, ou demande refusée : la page « Informations » s'ouvre à chaque connexion.
        // L'étudiant peut cliquer sur « Plus tard » ; la page reviendra à sa prochaine connexion.
        const demande = demandeDe(email);
        const aCompleter = !demande || demande.statut === STATUT.REFUSE;

        setTimeout(
          () => navigate(aCompleter ? "/etudiant/informations" : "/etudiant/dashboard"),
          2000,
        );
        return result;
      }}
    />
  );
}

function ProfileRoute() {
  const navigate = useNavigate();

  return (
    <ProfilePage
      backHref="/profil-demo"
      onLogout={() => {
        seDeconnecter();
        navigate("/login");
      }}
    />
  );
}

function RequireRole({ role, redirect, children }) {
  return getJeton() && getRole() === role ? (
    children
  ) : (
    <Navigate to={redirect} replace />
  );
}

/* Layout administratif */
function AdminShell() {
  const prefs = useAdminPrefs();
  return (
    <AdminProvider>
      <div className="adm-shell-wrap" data-adm-density={prefs.density}>
        <Outlet />
      </div>
    </AdminProvider>
  );
}

function AdminDefaultRedirect() {
  const prefs = useAdminPrefs();
  return <Navigate to={prefs.defaultLanding} replace />;
}

function AdminProfilePage() {
  const navigate = useNavigate();
  const prefs = useAdminPrefs();

  const handleLogout = () => {
    seDeconnecter();
    navigate("/admin/login");
  };

  return (
    <ProfilePage
      backHref={prefs.defaultLanding}
      header={<AdminHeader onLogout={handleLogout} />}
      onLogout={handleLogout}
    />
  );
}

function DashboardAdminPage() {
  const navigate = useNavigate();

  return (
    <AdminDashboard
      onLogout={() => {
        seDeconnecter();
        navigate("/admin/login");
      }}
    />
  );
}

function ParametresAdminPage() {
  const navigate = useNavigate();

  return (
    <AdminParametres
      onLogout={() => {
        seDeconnecter();
        navigate("/admin/login");
      }}
    />
  );
}

function AdminPage() {
  const navigate = useNavigate();

  return (
    <AdminTeachers
      api={adminApi}
      nomAffiche={getNomAffiche()}
      onLogout={() => {
        seDeconnecter();
        navigate("/admin/login");
      }}
    />
  );
}

function MatieresPage() {
  const navigate = useNavigate();

  return (
    <MatieresDesign
      onLogout={() => {
        seDeconnecter();
        navigate("/admin/login");
      }}
    />
  );
}

/* Validation des relevés de notes envoyés par les enseignants */
function ValidationsPage() {
  const navigate = useNavigate();

  return (
    <ValidationsNotes
      onLogout={() => {
        seDeconnecter();
        navigate("/admin/login");
      }}
    />
  );
}

/* Validation des demandes « Informations université » des étudiants */
function DemandesPage() {
  const navigate = useNavigate();

  return (
    <StudentRequests
      onLogout={() => {
        seDeconnecter();
        navigate("/admin/login");
      }}
    />
  );
}

/* Layout enseignant */
function EnseignantShell() {
  const navigate = useNavigate();

  return (
    <EnseignantLayout
      onLogout={() => {
        seDeconnecter();
        navigate("/enseignant/login");
      }}
    />
  );
}

function PortalPage({ portal, to }) {
  const navigate = useNavigate();

  return (
    <PortalLogin
      portal={portal}
      onLogin={(email, motDePasse, remember) =>
        seConnecter(
          email,
          motDePasse,
          remember,
          portal === "admin" ? "admin" : "enseignant",
        )
      }
      onChangePassword={changerMotDePasse}
      onSuccess={() => setTimeout(() => navigate(to), 900)}
    />
  );
}

function PageTableauDeBord() {
  const navigate = useNavigate();

  return (
    <Dashboard
      displayName={getNomAffiche()}
      onLogout={() => {
        seDeconnecter();
        navigate("/login");
      }}
    />
  );
}

/* Pages étudiant secondaires */
function PageEtudiant({ Page }) {
  const navigate = useNavigate();

  return (
    <Page
      displayName={getNomAffiche()}
      onLogout={() => {
        seDeconnecter();
        navigate("/login");
      }}
    />
  );
}

function AdminLoginRoute() {
  const prefs = useAdminPrefs();
  return <PortalPage portal="admin" to={prefs.defaultLanding} />;
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />

        {/* Étudiants */}
        <Route path="/register" element={<Register onSubmit={creerCompte} />} />

        <Route path="/login" element={<StudentLoginPage />} />

        <Route
          path="/forgot-password"
          element={<ForgotPassword onSubmit={motDePasseOublie} />}
        />

        <Route
          path="/reset-password"
          element={<ResetPassword onSubmit={reinitialiserMotDePasse} />}
        />

        <Route
          path="/profil"
          element={
            <RequireRole role="etudiant" redirect="/login">
              <ProfileRoute />
            </RequireRole>
          }
        />

        <Route
          path="/etudiant/dashboard"
          element={
            <RequireRole role="etudiant" redirect="/login">
              <PageTableauDeBord />
            </RequireRole>
          }
        />

        <Route
          path="/etudiant/informations"
          element={
            <RequireRole role="etudiant" redirect="/login">
              <PageEtudiant Page={UniversityInfo} />
            </RequireRole>
          }
        />

        <Route
          path="/etudiant/notes"
          element={
            <RequireRole role="etudiant" redirect="/login">
              <PageEtudiant Page={MesNotes} />
            </RequireRole>
          }
        />

        <Route
          path="/etudiant/bulletins"
          element={
            <RequireRole role="etudiant" redirect="/login">
              <PageEtudiant Page={Bulletins} />
            </RequireRole>
          }
        />

        <Route
          path="/etudiant/messages"
          element={
            <RequireRole role="etudiant" redirect="/login">
              <PageEtudiant Page={Messagerie} />
            </RequireRole>
          }
        />

        <Route
          path="/etudiant/parametres"
          element={
            <RequireRole role="etudiant" redirect="/login">
              <PageEtudiant Page={Parametres} />
            </RequireRole>
          }
        />

        <Route path="/profil-demo" element={<ProfileDemo />} />

        {/* Enseignants */}
        <Route
          path="/enseignant/login"
          element={<PortalPage portal="enseignant" to="/enseignant" />}
        />

        <Route
          path="/enseignant"
          element={
            <RequireRole role="enseignant" redirect="/enseignant/login">
              <EnseignantShell />
            </RequireRole>
          }
        >
          <Route index element={<DashboardEnseignant />} />
          <Route path="notes" element={<NotesEnseignant />} />
          <Route path="messages" element={<MessagesEnseignant />} />
          <Route path="parametres" element={<ParametresEnseignant />} />
        </Route>

        {/* Administration */}
        <Route path="/admin/login" element={<AdminLoginRoute />} />

        <Route
          path="/admin"
          element={
            <RequireRole role="admin" redirect="/admin/login">
              <AdminShell />
            </RequireRole>
          }
        >
          <Route index element={<AdminDefaultRedirect />} />
          <Route path="dashboard" element={<DashboardAdminPage />} />
          <Route path="enseignants" element={<AdminPage />} />
          <Route path="matieres" element={<MatieresPage />} />
          <Route path="validations" element={<ValidationsPage />} />
          <Route path="demandes" element={<DemandesPage />} />
          <Route path="parametres" element={<ParametresAdminPage />} />
          <Route path="profil" element={<AdminProfilePage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;