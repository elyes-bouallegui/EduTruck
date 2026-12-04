const { Op } = require("sequelize");
const { Etudiant } = require("../models");
const { NIVEAUX, FILIERES, SPECIALITES } = require("../config/classes");
const {
  CODES,
  ROLES,
  authenticateWithRole,
  verifierCompteEtudiant,
} = require("../services/authorization");
const {
  NUMERO_ETUDIANT_MAX,
  trimIfString,
  erreurNumeroEtudiant,
  erreurDateInscription,
  erreurProfilAcademique,
  parseId,
  estAbsent,
  parseBooleen,
} = require("../utils/validators");

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

const hasOwn = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

// ========================
// Helpers de réponse
// ========================

const ok = (message, extra = {}) => ({
  success: true,
  message,
  code: CODES.OK,
  ...extra,
});

const fail = (code, message, extra = {}) => ({
  success: false,
  message,
  code,
  ...extra,
});

const failFromAuth = (auth) => fail(auth.code, auth.message);

const toSoapEtudiant = (e) => ({
  idUtilisateur: e.idUtilisateur,
  numeroEtudiant: e.numeroEtudiant,
  niveau: e.niveau,
  filiere: e.filiere,
  specialite: e.specialite,
  dateInscription: String(e.dateInscription),
  actif: e.actif === true,
  createdAt: new Date(e.createdAt).toISOString(),
  updatedAt: new Date(e.updatedAt).toISOString(),
});

// Convertit une erreur Sequelize en réponse claire (validation / doublon / erreur interne).
const failFromDbError = (error, label) => {
  if (error.name === "SequelizeUniqueConstraintError") {
    const fields = Object.keys(error.fields || {});
    return fail(
      CODES.DONNEES_INVALIDES,
      fields.includes("numeroEtudiant")
        ? "Ce numéro étudiant est déjà utilisé."
        : "Un dossier étudiant existe déjà pour cet utilisateur.",
    );
  }
  if (error.name === "SequelizeValidationError") {
    const messages = [...new Set((error.errors || []).map((e) => e.message))];
    return fail(CODES.DONNEES_INVALIDES, messages.join(" ") || "Données invalides.");
  }
  console.error(`${label} error:`, error.message);
  return fail(CODES.ERREUR, "Erreur interne du service étudiants.");
};

// Échappe les jokers LIKE (%, _, \) pour une recherche littérale.
const escapeLike = (value) => value.replace(/[\\%_]/g, "\\$&");

// ========================
// 1. creerEtudiant (admin)
// ========================
const creerEtudiant = async (args) => {
  try {
    const input = args || {};

    const auth = await authenticateWithRole(input.jeton, [ROLES.ADMIN]);
    if (!auth.ok) return failFromAuth(auth);

    // Validation locale complète (toutes les erreurs sont retournées ensemble).
    const erreurs = [];

    const idUtilisateur = parseId(input.idUtilisateur);
    if (idUtilisateur === null) {
      erreurs.push("L'identifiant utilisateur doit être un entier strictement positif.");
    }

    const numeroEtudiant = trimIfString(input.numeroEtudiant);
    const erreurNumero = erreurNumeroEtudiant(numeroEtudiant);
    if (erreurNumero) erreurs.push(erreurNumero);

    const profil = {
      niveau: trimIfString(input.niveau),
      filiere: trimIfString(input.filiere),
      specialite: trimIfString(input.specialite),
    };
    const erreurProfil = erreurProfilAcademique(profil);
    if (erreurProfil) erreurs.push(erreurProfil);

    const dateInscription = trimIfString(input.dateInscription);
    const erreurDate = erreurDateInscription(dateInscription);
    if (erreurDate) erreurs.push(erreurDate);

    if (erreurs.length > 0) {
      return fail(CODES.DONNEES_INVALIDES, erreurs.join(" "));
    }

    // Le compte cible doit exister, être un étudiant et être actif (Authentication Service).
    const verification = await verifierCompteEtudiant(input.jeton, idUtilisateur);
    if (!verification.ok) return failFromAuth(verification);

    if (await Etudiant.findByPk(idUtilisateur)) {
      return fail(
        CODES.DONNEES_INVALIDES,
        "Un dossier étudiant existe déjà pour cet utilisateur.",
      );
    }
    if (await Etudiant.findOne({ where: { numeroEtudiant } })) {
      return fail(CODES.DONNEES_INVALIDES, "Ce numéro étudiant est déjà utilisé.");
    }

    const etudiant = await Etudiant.create({
      idUtilisateur,
      numeroEtudiant,
      ...profil,
      dateInscription,
      actif: true,
    });

    return ok("Étudiant créé.", { etudiant: toSoapEtudiant(etudiant) });
  } catch (error) {
    return failFromDbError(error, "creerEtudiant");
  }
};

// ========================
// 2. obtenirEtudiant (admin : tous ; étudiant : son dossier actif)
// ========================
const obtenirEtudiant = async (args) => {
  try {
    const input = args || {};

    const auth = await authenticateWithRole(input.jeton, [
      ROLES.ADMIN,
      ROLES.ETUDIANT,
    ]);
    if (!auth.ok) return failFromAuth(auth);

    const id = parseId(input.idUtilisateur);
    const estEtudiant = auth.user.role === ROLES.ETUDIANT;

    if (estEtudiant) {
      // Réponse identique que l'identifiant demandé existe ou non : aucune fuite.
      if (id === null || id !== auth.user.idUtilisateur) {
        return fail(
          CODES.NON_AUTORISE,
          "Accès refusé : vous ne pouvez consulter que votre propre dossier.",
        );
      }
    } else if (id === null) {
      return fail(
        CODES.DONNEES_INVALIDES,
        "L'identifiant utilisateur doit être un entier strictement positif.",
      );
    }

    const etudiant = await Etudiant.findByPk(id);
    if (!etudiant) return fail(CODES.INTROUVABLE, "Étudiant introuvable.");

    if (estEtudiant && !etudiant.actif) {
      return fail(CODES.INACTIF, "Votre dossier étudiant est inactif.");
    }

    return ok("Étudiant trouvé.", { etudiant: toSoapEtudiant(etudiant) });
  } catch (error) {
    return failFromDbError(error, "obtenirEtudiant");
  }
};

// ========================
// 3. listerEtudiants (admin)
// ========================

// Entier >= 1 optionnel. Retourne { valeur } ou { erreur }.
const parseEntierPositifOptionnel = (value, defaut, nom) => {
  if (estAbsent(value)) return { valeur: defaut };
  const id = parseId(value);
  return id === null
    ? { erreur: `Le paramètre ${nom} doit être un entier supérieur ou égal à 1.` }
    : { valeur: id };
};

const listerEtudiants = async (args) => {
  try {
    const input = args || {};

    const auth = await authenticateWithRole(input.jeton, [ROLES.ADMIN]);
    if (!auth.ok) return failFromAuth(auth);

    const erreurs = [];

    const p = parseEntierPositifOptionnel(input.page, DEFAULT_PAGE, "page");
    if (p.erreur) erreurs.push(p.erreur);
    const l = parseEntierPositifOptionnel(input.limit, DEFAULT_LIMIT, "limit");
    if (l.erreur) erreurs.push(l.erreur);

    let inclureInactifs = false;
    if (!estAbsent(input.inclureInactifs)) {
      inclureInactifs = parseBooleen(input.inclureInactifs);
      if (inclureInactifs === undefined) {
        erreurs.push("Le paramètre inclureInactifs doit être un booléen.");
      }
    }

    const filtre = (nom, valide, message) => {
      if (estAbsent(input[nom])) return undefined;
      const valeur = trimIfString(input[nom]);
      if (typeof valeur !== "string" || !valide(valeur)) {
        erreurs.push(message);
        return undefined;
      }
      return valeur;
    };

    const niveau = filtre("niveau", (v) => NIVEAUX.includes(v), `Filtre niveau invalide (valeurs : ${NIVEAUX.join(", ")}).`);
    const filiere = filtre("filiere", (v) => hasOwn(FILIERES, v), `Filtre filière invalide (valeurs : ${Object.keys(FILIERES).join(", ")}).`);
    const specialite = filtre("specialite", (v) => SPECIALITES.includes(v), "Filtre spécialité invalide.");
    const recherche = filtre(
      "recherche",
      (v) => v.length <= NUMERO_ETUDIANT_MAX,
      `La recherche ne doit pas dépasser ${NUMERO_ETUDIANT_MAX} caractères.`,
    );

    if (erreurs.length > 0) {
      return fail(CODES.DONNEES_INVALIDES, erreurs.join(" "));
    }

    const page = p.valeur;
    const limit = Math.min(l.valeur, MAX_LIMIT);

    const where = {};
    if (!inclureInactifs) where.actif = true;
    if (niveau) where.niveau = niveau;
    if (filiere) where.filiere = filiere;
    if (specialite) where.specialite = specialite;
    if (recherche) {
      where.numeroEtudiant = { [Op.iLike]: `%${escapeLike(recherche)}%` };
    }

    const { count, rows } = await Etudiant.findAndCountAll({
      where,
      order: [
        ["numeroEtudiant", "ASC"],
        ["idUtilisateur", "ASC"],
      ],
      limit,
      offset: (page - 1) * limit,
    });

    return ok(count === 0 ? "Aucun étudiant trouvé." : "Liste des étudiants.", {
      currentPage: page,
      totalPages: Math.ceil(count / limit),
      totalItems: count,
      etudiants: rows.map(toSoapEtudiant),
    });
  } catch (error) {
    return failFromDbError(error, "listerEtudiants");
  }
};

// ========================
// 4. modifierEtudiant (admin) : champs académiques uniquement + réactivation
// ========================
const modifierEtudiant = async (args) => {
  try {
    const input = args || {};

    const auth = await authenticateWithRole(input.jeton, [ROLES.ADMIN]);
    if (!auth.ok) return failFromAuth(auth);

    const erreurs = [];

    const idUtilisateur = parseId(input.idUtilisateur);
    if (idUtilisateur === null) {
      erreurs.push("L'identifiant utilisateur doit être un entier strictement positif.");
    }

    let reactiver = false;
    if (!estAbsent(input.reactiver)) {
      reactiver = parseBooleen(input.reactiver);
      if (reactiver === undefined) {
        erreurs.push("Le paramètre reactiver doit être un booléen.");
      }
    }

    // Seuls niveau, filiere et specialite sont modifiables (jamais idUtilisateur / actif).
    const modifications = {};
    for (const champ of ["niveau", "filiere", "specialite"]) {
      if (estAbsent(input[champ])) continue;
      if (typeof input[champ] !== "string") {
        erreurs.push(`Le champ ${champ} doit être une chaîne de caractères.`);
        continue;
      }
      modifications[champ] = input[champ].trim();
    }

    if (
      erreurs.length === 0 &&
      Object.keys(modifications).length === 0 &&
      reactiver !== true
    ) {
      erreurs.push("Aucune modification demandée.");
    }

    if (erreurs.length > 0) {
      return fail(CODES.DONNEES_INVALIDES, erreurs.join(" "));
    }

    const etudiant = await Etudiant.findByPk(idUtilisateur);
    if (!etudiant) return fail(CODES.INTROUVABLE, "Étudiant introuvable.");

    // Chargement + affectation + save() : la combinaison complète est revalidée.
    etudiant.set(modifications);

    const erreurProfil = erreurProfilAcademique({
      niveau: etudiant.niveau,
      filiere: etudiant.filiere,
      specialite: etudiant.specialite,
    });
    if (erreurProfil) return fail(CODES.DONNEES_INVALIDES, erreurProfil);

    let reactive = false;
    if (reactiver === true && etudiant.actif !== true) {
      // Le compte d'authentification doit toujours exister, être étudiant et actif.
      const verification = await verifierCompteEtudiant(input.jeton, idUtilisateur);
      if (!verification.ok) return failFromAuth(verification);
      etudiant.actif = true;
      reactive = true;
    }

    await etudiant.save();

    return ok(reactive ? "Étudiant modifié et réactivé." : "Étudiant modifié.", {
      etudiant: toSoapEtudiant(etudiant),
    });
  } catch (error) {
    return failFromDbError(error, "modifierEtudiant");
  }
};

// ========================
// 5. supprimerEtudiant (admin) : suppression logique uniquement
// ========================
const supprimerEtudiant = async (args) => {
  try {
    const input = args || {};

    const auth = await authenticateWithRole(input.jeton, [ROLES.ADMIN]);
    if (!auth.ok) return failFromAuth(auth);

    const id = parseId(input.idUtilisateur);
    if (id === null) {
      return fail(
        CODES.DONNEES_INVALIDES,
        "L'identifiant utilisateur doit être un entier strictement positif.",
      );
    }

    const etudiant = await Etudiant.findByPk(id);
    if (!etudiant) return fail(CODES.INTROUVABLE, "Étudiant introuvable.");

    if (etudiant.actif !== true) {
      return ok("Le dossier étudiant est déjà désactivé.");
    }

    // Jamais de destroy() : ni dossier, ni compte d'authentification, ni notes supprimés.
    etudiant.actif = false;
    await etudiant.save();

    return ok("Dossier étudiant désactivé.");
  } catch (error) {
    return failFromDbError(error, "supprimerEtudiant");
  }
};

// ========================
// 6. verifierExistenceEtudiant (admin : tout ID ; étudiant : son propre ID)
// ========================
// success = true uniquement si le dossier existe ET est actif.
// code : OK (actif) | INACTIF (existe, inactif) | INTROUVABLE (inexistant)
const verifierExistenceEtudiant = async (args) => {
  try {
    const input = args || {};

    const auth = await authenticateWithRole(input.jeton, [
      ROLES.ADMIN,
      ROLES.ETUDIANT,
    ]);
    if (!auth.ok) return failFromAuth(auth);

    const id = parseId(input.idUtilisateur);

    if (auth.user.role === ROLES.ETUDIANT) {
      // Réponse identique pour tout autre identifiant, existant ou non.
      if (id === null || id !== auth.user.idUtilisateur) {
        return fail(
          CODES.NON_AUTORISE,
          "Accès refusé : vous ne pouvez vérifier que votre propre identifiant.",
        );
      }
    } else if (id === null) {
      return fail(
        CODES.DONNEES_INVALIDES,
        "L'identifiant utilisateur doit être un entier strictement positif.",
      );
    }

    const etudiant = await Etudiant.findByPk(id);

    if (!etudiant) {
      return fail(CODES.INTROUVABLE, "Aucun dossier étudiant pour cet identifiant.", {
        existe: false,
        actif: false,
      });
    }

    if (etudiant.actif !== true) {
      return fail(CODES.INACTIF, "Le dossier étudiant existe mais est inactif.", {
        existe: true,
        actif: false,
      });
    }

    return ok("Le dossier étudiant existe et est actif.", {
      existe: true,
      actif: true,
    });
  } catch (error) {
    return failFromDbError(error, "verifierExistenceEtudiant");
  }
};

module.exports = {
  creerEtudiant,
  obtenirEtudiant,
  listerEtudiants,
  modifierEtudiant,
  supprimerEtudiant,
  verifierExistenceEtudiant,
};
