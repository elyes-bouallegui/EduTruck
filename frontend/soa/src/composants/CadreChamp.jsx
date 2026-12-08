import { forwardRef } from "react";
import "./CadreChamp.css";

/**
 * Coquille commune à tous les champs : label + zone de saisie + message d'erreur.
 * Ref = la zone de saisie (pour l'animation shake).
 */
const FieldShell = forwardRef(function FieldShell(
  { id, label, required, hint = null, error, errorId, children },
  ref,
) {
  return (
    <div className="fld">
      <label htmlFor={id}>
        {label} {required && <i>*</i>}
      </label>
      {hint}
      <div ref={ref} className={"fld-in" + (error ? " bad" : "")}>
        {children}
      </div>
      <div id={errorId} className="fld-err">
        {error}
      </div>
    </div>
  );
});

export default FieldShell;
