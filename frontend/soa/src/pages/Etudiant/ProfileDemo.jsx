// src/profile/ProfileDemo.jsx
// Page de TEST : permet de voir le menu du header et la page profil sans inscription ni backend.
// À supprimer quand tout fonctionne.
import { useState } from "react";
import ProfileMenu from "./ProfileMenu";
<<<<<<< HEAD
import { saveProfile, clearProfile } from "./utils/profileStore";
=======
import { saveProfile, clearProfile } from "./profileStore";
>>>>>>> origin/main

// Petite photo de test dessinée dans un canvas (aucun fichier nécessaire)
function fakePhoto() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d");
  const g = x.createLinearGradient(0, 0, 128, 128);
  g.addColorStop(0, "#ff9a4a");
  g.addColorStop(1, "#6a7bff");
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  x.fillStyle = "#fff";
  x.beginPath();
  x.arc(64, 48, 22, 0, Math.PI * 2);
  x.fill();
  x.beginPath();
  x.ellipse(64, 118, 40, 30, 0, 0, Math.PI * 2);
  x.fill();
  return c.toDataURL("image/jpeg", 0.85);
}

const btn = {
  padding: "12px 18px",
  border: 0,
  borderRadius: 12,
  cursor: "pointer",
  background: "#ffab4a",
  color: "#2a2c5a",
  font: "800 14px Mulish, Inter, sans-serif",
};

export default function ProfileDemo() {
  const [msg, setMsg] = useState("");

  return (
    <div
      style={{
        minHeight: "100vh",
        padding: "24px 40px",
        background: "linear-gradient(160deg,#cdd3f3,#a9b4e8)",
        fontFamily: "Mulish, Inter, sans-serif",
        color: "#2a2c5a",
      }}
    >
      {/* faux header du dashboard */}
      <header
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <b style={{ fontSize: 28 }}>Notelyx.</b>
        <ProfileMenu
          profileHref="/profil"
          onLogout={() => {
            clearProfile();
            setMsg("Déconnexion appelée ✔ (profil effacé)");
          }}
        />
      </header>

      <main
        style={{
          maxWidth: 560,
          margin: "60px auto",
          padding: 26,
          borderRadius: 24,
          background: "rgba(255,255,255,.92)",
        }}
      >
        <h1 style={{ marginTop: 0 }}>Test du profil</h1>
        <p>
          Clique sur un bouton, puis regarde le <b>haut à droite</b> et la page
          « Mon profil ».
        </p>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button
            style={btn}
            onClick={() => {
              saveProfile({
                nomUtilisateur: "Sarra Hajri",
                email: "sarra.hajri@gmail.com",
                telephone: "+21622123456",
                photoProfil: fakePhoto(),
              });
              setMsg("Profil de test (avec photo) enregistré ✔");
            }}
          >
            Profil avec photo
          </button>
          <button
            style={btn}
            onClick={() => {
              clearProfile();
              saveProfile({
                nomUtilisateur: "Ines Mejri",
                email: "ines.mejri@gmail.com",
                telephone: "+21699111222",
              });
              setMsg("Profil sans photo enregistré ✔ (initiales)");
            }}
          >
            Profil sans photo
          </button>
          <button
            style={{
              ...btn,
              background: "#fff",
              border: "1.5px solid #c9cff2",
            }}
            onClick={() => {
              clearProfile();
              setMsg("Profil effacé ✔");
            }}
          >
            Effacer
          </button>
        </div>

        {msg && <p style={{ color: "#15803d", fontWeight: 700 }}>{msg}</p>}

        <p>
          <a href="/profil" style={{ color: "#b45f06", fontWeight: 800 }}>
            → Ouvrir la page « Mon profil »
          </a>
        </p>
      </main>
    </div>
  );
}
