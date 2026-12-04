<<<<<<< HEAD
// src/App.jsx (projet EduTruck)
=======
>>>>>>> origin/main
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
<<<<<<< HEAD
  Outlet,
=======
>>>>>>> origin/main
  useNavigate,
} from "react-router-dom";

import Register from "./pages/Etudiant/Register";
import Login from "./pages/Etudiant/Login";
import ForgotPassword from "./pages/Etudiant/ForgotPassword";
import ResetPassword from "./pages/Etudiant/ResetPassword";
import PortalLogin from "./pages/Enseignant/PortalLogin";
<<<<<<< HEAD
import AdminTeachers from "./pages/Administrateur/AdminTeachers";
import ProfilePage from "./pages/Etudiant/ProfilePage";
import ProfileDemo from "./pages/Etudiant/ProfileDemo";
import MatieresDesign from "./pages/Administrateur/MatieresDesign";
import ValidationsNotes from "./pages/Administrateur/ValidationsNotes";
import AdminHeader from "./pages/Administrateur/AdminHeader";
import { AdminProvider } from "./pages/Administrateur/AdminContext";
import Dashboard from "./pages/Etudiant/Dashboard";
import MesNotes from "./pages/Etudiant/MesNotes";
import Bulletins from "./pages/Etudiant/Bulletins";
import Messagerie from "./pages/Etudiant/Messagerie";
import Home from "./Home";

/* Espace enseignant : un layout (rail + filtres) et trois pages */
import EnseignantLayout from "./pages/Enseignant/dash/EnseignantLayout";
import DashboardEnseignant from "./pages/Enseignant/DashboardEnseignant";
import NotesEnseignant from "./pages/Enseignant/NotesEnseignant";
import MessagesEnseignant from "./pages/Enseignant/MessagesEnseignant";

=======
import Notes from "./pages/Enseignant/Notes";
import AdminTeachers from "./pages/Enseignant/AdminTeachers";
import ProfilePage from "./pages/Etudiant/ProfilePage";
import ProfileDemo from "./pages/Etudiant/ProfileDemo";
import MatieresDesign from "./pages/Administrateur/MatieresDesign";
import Dashboard from "./pages/Etudiant/Dashboard";
import MesNotes from "./pages/Etudiant/MesNotes";
import Bulletins from "./pages/Etudiant/Bulletins";
import Home from "./Home";
>>>>>>> origin/main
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
        setTimeout(() => navigate("/etudiant/dashboard"), 2000);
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

<<<<<<< HEAD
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

=======
>>>>>>> origin/main
function AdminPage() {
  const navigate = useNavigate();
  return (
    <AdminTeachers
      api={adminApi}
<<<<<<< HEAD
=======
      nomAffiche={getNomAffiche()}
>>>>>>> origin/main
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

<<<<<<< HEAD
/* Validation des relevés de notes envoyés par les enseignants (admin uniquement) */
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

/* Layout enseignant : fournit la déconnexion au rail / à la barre du haut.
   Les pages (Dashboard, Notes, Messages) s'affichent à la place de <Outlet />. */
function EnseignantShell() {
  const navigate = useNavigate();
  return (
    <EnseignantLayout
=======
function NotesPage() {
  const navigate = useNavigate();
  return (
    <Notes
>>>>>>> origin/main
      onLogout={() => {
        seDeconnecter();
        navigate("/enseignant/login");
      }}
    />
  );
}

<<<<<<< HEAD
=======
function TeacherHome() {
  const navigate = useNavigate();
  return (
    <div style={{ padding: 40, fontFamily: "Inter, system-ui, sans-serif" }}>
      <h1>Bienvenue {getNomAffiche()} 👋</h1>
      <p>Ton espace enseignant arrive bientôt.</p>
      <p>
        <a href="/enseignant/notes">Saisie des notes →</a>
      </p>
      <button
        onClick={() => {
          seDeconnecter();
          navigate("/enseignant/login");
        }}
      >
        Déconnexion
      </button>
    </div>
  );
}

>>>>>>> origin/main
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

<<<<<<< HEAD
/* Pages étudiant secondaires (Mes notes, Mes bulletins, Messagerie) :
=======
/* Pages étudiant secondaires (Mes notes, Mes bulletins) :
>>>>>>> origin/main
   fournit le nom affiché et la déconnexion à la page reçue. */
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
<<<<<<< HEAD
        <Route
          path="/etudiant/messages"
          element={
            <RequireRole role="etudiant" redirect="/login">
              <PageEtudiant Page={Messagerie} />
            </RequireRole>
          }
        />
=======
>>>>>>> origin/main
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
<<<<<<< HEAD
              <EnseignantShell />
            </RequireRole>
          }
        >
          <Route index element={<DashboardEnseignant />} />
          <Route path="notes" element={<NotesEnseignant />} />
          <Route path="messages" element={<MessagesEnseignant />} />
        </Route>
=======
              <TeacherHome />
            </RequireRole>
          }
        />
        <Route
          path="/enseignant/notes"
          element={
            <RequireRole role="enseignant" redirect="/enseignant/login">
              <NotesPage />
            </RequireRole>
          }
        />
>>>>>>> origin/main

        {/* Administration */}
        <Route
          path="/admin/login"
          element={<PortalPage portal="admin" to="/admin/enseignants" />}
        />
        <Route
<<<<<<< HEAD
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
          <Route path="profil" element={<AdminProfilePage />} />
        </Route>
=======
          path="/admin/enseignants"
          element={
            <RequireRole role="admin" redirect="/admin/login">
              <AdminPage />
            </RequireRole>
          }
        />
        <Route
          path="/admin/matieres"
          element={
            <RequireRole role="admin" redirect="/admin/login">
              <MatieresPage />
            </RequireRole>
          }
        />
>>>>>>> origin/main
      </Routes>
    </BrowserRouter>
  );
}

export default App;