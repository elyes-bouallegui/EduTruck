import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

const fmt = (v) => (v == null || Number.isNaN(v) ? "-" : (Math.round(v * 100) / 100).toString().replace(".", ","));
const safe = (s) => String(s).replace(/[^\w-]+/g, "_");

const entete = (doc, titre) => {
  doc.setFillColor(75, 63, 143);
  doc.rect(0, 0, 210, 24, "F");
  doc.setTextColor(255);
  doc.setFontSize(16);
  doc.text("EduTruck", 14, 15);
  doc.setFontSize(11);
  doc.text(titre, 196, 15, { align: "right" });
  doc.setTextColor(40);
};

/* Relevé de notes d'une classe + matière (envoyé à l'administration) */
export function genererPdfNotes({ classe, matiere, coef, types, lignes, enseignant }) {
  const doc = new jsPDF();
  entete(doc, "Relevé de notes");

  const moys = lignes.map((l) => l.moy).filter((m) => m != null);
  const moyClasse = moys.length ? moys.reduce((s, m) => s + m, 0) / moys.length : null;

  doc.setFontSize(12);
  doc.text(`Classe : ${classe}`, 14, 36);
  doc.text(`Matière : ${matiere} (coefficient ${coef})`, 14, 43);
  doc.text(`Enseignant : ${enseignant || "-"}`, 14, 50);
  doc.text(`Date d'envoi : ${new Date().toLocaleDateString("fr-FR")}`, 14, 57);

  autoTable(doc, {
    startY: 64,
    head: [["N°", "Étudiant", ...types, "Moyenne"]],
    body: lignes.map((l, i) => [i + 1, l.nom, ...types.map((t) => fmt(l.notes[t])), fmt(l.moy)]),
    headStyles: { fillColor: [75, 63, 143] },
    styles: { fontSize: 10 },
  });

  const y = doc.lastAutoTable.finalY + 10;
  doc.setFontSize(11);
  doc.text(`Moyenne de la classe : ${fmt(moyClasse)} / 20`, 14, y);
  if (moys.length)
    doc.text(`Meilleure moyenne : ${fmt(Math.max(...moys))}   |   Plus basse : ${fmt(Math.min(...moys))}`, 14, y + 7);
  doc.text("Signature de l'enseignant :", 14, y + 24);

  return {
    dataUri: doc.output("datauristring"),
    telecharger: () => doc.save(`Releve_${safe(classe)}_${safe(matiere)}.pdf`),
  };
}

/* Bulletin personnel d'un étudiant (uniquement après validation de l'admin) */
export function genererBulletinEtudiant({ nom, bulletins, moyenne }) {
  const doc = new jsPDF();
  entete(doc, "Bulletin de notes");
  doc.setFontSize(12);
  doc.text(`Étudiant : ${nom}`, 14, 36);
  doc.text(`Édité le ${new Date().toLocaleDateString("fr-FR")}`, 14, 43);

  autoTable(doc, {
    startY: 52,
    head: [["Matière", "Coef.", "Détail des notes", "Moyenne"]],
    body: bulletins.map((b) => [
      b.matiere,
      b.coef,
      b.types.map((t) => `${t} : ${fmt(b.notes[t])}`).join("    "),
      fmt(b.moy),
    ]),
    headStyles: { fillColor: [75, 63, 143] },
    styles: { fontSize: 10 },
  });

  const y = doc.lastAutoTable.finalY + 10;
  doc.setFontSize(13);
  doc.text(`Moyenne générale : ${fmt(moyenne)} / 20`, 14, y);
  doc.setFontSize(9);
  doc.text("Document publié après validation par l'administration.", 14, y + 8);
  doc.save(`Bulletin_${safe(nom)}.pdf`);
}