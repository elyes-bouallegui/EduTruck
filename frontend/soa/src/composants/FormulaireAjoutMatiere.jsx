import { useEffect, useState } from "react";
import { Graduation } from "./icones";
import "./FormulaireAjoutMatiere.css";

/* Formulaire "Ajouter une matière".
   onAdd({ nom_matiere, coefficient, specialite }) est asynchrone et doit retourner :
   - null si l'ajout a réussi
   - un message d'erreur (string) sinon (message du backend affiché tel quel). */

export default function AddSubjectForm({ filiere, specialite, onAdd }) {
  const [name, setName] = useState("");
  const [coef, setCoef] = useState("");
  const [spec, setSpec] = useState(specialite);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // Synchronise la spécialité sélectionnée avec le contexte choisi au-dessus
  useEffect(() => {
    setSpec(specialite);
    setError("");
  }, [specialite, filiere.id]);

  const handleAdd = async () => {
    const coefNum = parseFloat(String(coef).replace(",", "."));

    if (!name.trim()) {
      setError("Le nom de la matière est obligatoire.");
      return;
    }

    if (isNaN(coefNum) || coefNum <= 0 || coefNum > 5) {
      setError("Le coefficient doit être un nombre entre 0 et 5.");
      return;
    }

    setBusy(true);
    const err = await onAdd({
      nom_matiere: name.trim(),
      coefficient: Math.round(coefNum * 100) / 100,
      specialite: spec,
    });
    setBusy(false);

    if (err) {
      setError(err);
      return;
    }

    setName("");
    setCoef("");
    setError("");
  };

  return (
    <div className="asf-card">
      <div className="asf-head">
        <div className="asf-ico">
          <Graduation />
        </div>
        <h2>Ajouter une matière</h2>
      </div>

      <div className="asf-form">
        <label className="asf-field grow">
          <span>Nom de la matière</span>
          <input
            type="text"
            id="nomMatiere"
            name="nomMatiere"
            placeholder="Ex : Algorithmique"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>

        <label className="asf-field coef">
          <span>Coefficient /5</span>
          <input
            type="text"
            id="coefficient"
            name="coefficient"
            placeholder="Ex : 3"
            inputMode="decimal"
            value={coef}
            onChange={(e) => setCoef(e.target.value)}
          />
        </label>
      </div>

      <label className="asf-field full">
        <span>Spécialité requise</span>
        <select
          id="specialiteMatiere"
          name="specialiteMatiere"
          value={spec}
          onChange={(e) => setSpec(e.target.value)}
        >
          {filiere.specialites.map((sp) => (
            <option key={sp} value={sp}>
              {sp}
            </option>
          ))}
        </select>
      </label>

      <p className="asf-hint">
        Sera ajoutée à :{" "}
        <b>
          {filiere.short} · {spec}
        </b>
      </p>

      {error && <p className="asf-error">{error}</p>}

      <button
        type="button"
        className="asf-btn"
        onClick={handleAdd}
        disabled={busy}
      >
        {busy ? "Ajout…" : "+ Ajouter la matière"}
      </button>
    </div>
  );
}
