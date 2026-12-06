import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  Outlet,
  useNavigate,
} from "react-router-dom";

import Register from "./pages/Etudiant/Register";
import Login from "./pages/Etudiant/Login";
import ForgotPassword from "./pages/Etudiant/ForgotPassword";
import ResetPassword from "./pages/Etudiant/ResetPassword";
import PortalLogin from "./pages/Enseignant/PortalLogin";

import AdminTeachers from "./pages/Administrateur/AdminTeachers";
import ProfilePage from "./pages/Etudiant/ProfilePage";
import ProfileDemo from "./pages/Etudiant/ProfileDemo";
import MatieresDesign from "./pages/Administrateur/MatieresDesign";
import ValidationsNotes from "./pages/Administrateur/ValidationsNotes";
import StudentRequests from "./pages/Administrateur/StudentRequests";
import AdminHeader from "./pages/Administrateur/AdminHeader";
import { AdminProvider } from "./pages/Administrateur/AdminContext";

import Dashboard from "./pages/Etudiant/Dashboard";
import MesNotes from "./pages/Etudiant/MesNotes";
import Bulletins from "./pages/Etudiant/Bulletins";
import Messagerie from "./pages/Etudiant/Messagerie";
import UniversityInfo from "./pages/Etudiant/UniversityInfo";
import Parametres from "./pages/Etudiant/Parametres";
import { saveProfile } from "./pages/Etudiant/utils/profileStore";
import { demandeDe, STATUT } from "./pages/Etudiant/utils/demandesUniversite";
import "./pages/Etudiant/utils/themeStore"; // applique le thème choisi (clair / sombre) dès le démarrage
import Home from "./Home";

/* Espace enseignant */
import EnseignantLayout from "./pages/Enseignant/dash/EnseignantLayout";
import DashboardEnseignant from "./pages/Enseignant/DashboardEnseignant";
import NotesEnseignant from "./pages/Enseignant/NotesEnseignant";
import MessagesEnseignant from "./pages/Enseignant/MessagesEnseignant";

import { definirSpecialites } from "./matiereClient";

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
} from "./esbClient";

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
  return (
    <AdminProvider>
      <Outlet />
    </AdminProvider>
  );
}

function AdminProfilePage() {
  const navigate = useNavigate();

  const handleLogout = () => {
    seDeconnecter();
    navigate("/admin/login");
  };

  return (
    <ProfilePage
      backHref="/admin/enseignants"
      header={<AdminHeader onLogout={handleLogout} />}
      onLogout={handleLogout}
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
        </Route>

        {/* Administration */}
        <Route
          path="/admin/login"
          element={<PortalPage portal="admin" to="/admin/enseignants" />}
        />

        <Route
          path="/admin"
          element={
            <RequireRole role="admin" redirect="/admin/login">
              <AdminShell />
            </RequireRole>
          }
        >
          <Route index element={<Navigate to="enseignants" replace />} />
          <Route path="enseignants" element={<AdminPage />} />
          <Route path="matieres" element={<MatieresPage />} />
          <Route path="validations" element={<ValidationsPage />} />
          <Route path="demandes" element={<DemandesPage />} />
          <Route path="profil" element={<AdminProfilePage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;