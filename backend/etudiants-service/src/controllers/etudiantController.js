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
  erreurDateNaissance,
  erreurProfilAcademique,
  parseId,
  estAbsent,
  parseBooleen,
} = require("../utils/validators");
const { erreurGroupeAcademique } = require("../utils/groupeAcademique");
const sequelize = require("../config/config");
const { assignerGroupe } = require("../services/assignationGroupe");

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

const hasOwn = (object, key) =>
  Object.prototype.hasOwnProperty.call(object, key);

// ========================
// Workflow du profil académique
// ========================
// NON_RENSEIGNE -> (soumettreProfil) -> EN_ATTENTE -> (traiterProfil, admin) -> APPROUVE | REFUSE
// REFUSE -> l'étudiant corrige puis soumet à nouveau -> EN_ATTENTE

const STATUTS = Object.freeze({
  NON_RENSEIGNE: "NON_RENSEIGNE",
  EN_ATTENTE: "EN_ATTENTE",
  APPROUVE: "APPROUVE",
  REFUSE: "REFUSE",
});

// L'étudiant ne peut modifier / soumettre son profil que dans ces statuts.
const STATUTS_MODIFIABLES = [STATUTS.NON_RENSEIGNE, STATUTS.REFUSE];

// Décisions possibles pour traiterProfil (identiques au statut résultant).
const DECISIONS = [STATUTS.APPROUVE, STATUTS.REFUSE];

// Champs qu'un étudiant peut renseigner lui-même.
// NOTE: "groupe" est absent — il est affecté automatiquement par assignationGroupe.js
// (creerEtudiant / soumettreProfil) et jamais défini par l'étudiant.
const CHAMPS_PROFIL = [
  "numeroEtudiant",
  "dateNaissance",
  "niveau",
  "filiere",
  "specialite",
  "cin",
  "etablissement",
  "anneeUniversitaire",
];

// Longueurs maximales des colonnes facultatives (le CIN est validé par le modèle).
const LONGUEURS_MAX = { etablissement: 100, anneeUniversitaire: 9, groupe: 10 };

// Champs académiques que l'admin peut corriger (comportement existant de modifierEtudiant).
const CHAMPS_ACADEMIQUES = ["niveau", "filiere", "specialite"];

// Jamais acceptés dans la saisie d'un étudiant : définis uniquement par le service.
// "groupe" est interdit : il est affecté automatiquement par le service
// (assignationGroupe.js) et conservé lors des re-soumissions (Rule 7/8).
const CHAMPS_INTERDITS_ETUDIANT = [
  "idUtilisateur",
  "statutAcademique",
  "motifRefus",
  "actif",
  "reactiver",
  "groupe",
];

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

// L'ordre des clés suit l'ordre de EtudiantType dans le WSDL.
// Les champs non renseignés sont renvoyés comme chaîne vide.
const toSoapEtudiant = (e) => ({
  idUtilisateur: e.idUtilisateur,
  numeroEtudiant: e.numeroEtudiant ?? "",
  niveau: e.niveau ?? "",
  filiere: e.filiere ?? "",
  specialite: e.specialite ?? "",
  dateNaissance: e.dateNaissance ? String(e.dateNaissance) : "",
  cin: e.cin ?? "",
  etablissement: e.etablissement ?? "",
  anneeUniversitaire: e.anneeUniversitaire ?? "",
  groupe: e.groupe ?? "",
  statutAcademique: e.statutAcademique,
  motifRefus: e.motifRefus ?? "",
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
    return fail(
      CODES.DONNEES_INVALIDES,
      messages.join(" ") || "Données invalides.",
    );
  }
  console.error(`${label} error:`, error.message);
  return fail(CODES.ERREUR, "Erreur interne du service étudiants.");
};

// Échappe les jokers LIKE (%, _, \) pour une recherche littérale.
const escapeLike = (value) => value.replace(/[\\%_]/g, "\\$&");

// ========================
// Helpers du profil
// ========================

// Champs interdits présents dans la saisie d'un étudiant (liste de noms).
const champsInterditsPresents = (input) =>
  CHAMPS_INTERDITS_ETUDIANT.filter((champ) => !estAbsent(input[champ]));

const failChampsInterdits = (champs) =>
  fail(
    CODES.NON_AUTORISE,
    `Champ(s) non modifiable(s) par un étudiant : ${champs.join(", ")}.`,
  );

// Extrait les champs autorisés présents dans la saisie (chaînes rognées).
// Les erreurs de type sont ajoutées à `erreurs`.
const extraireChamps = (input, noms, erreurs) => {
  const champs = {};
  for (const nom of noms) {
    if (estAbsent(input[nom])) continue;
    if (typeof input[nom] !== "string") {
      erreurs.push(`Le champ ${nom} doit être une chaîne de caractères.`);
      continue;
    }
    champs[nom] = input[nom].trim();
  }
  return champs;
};

// Brouillon : chaque champ présent doit être valide.
// La cohérence niveau / filière / spécialité est exigée à la soumission.
const erreursBrouillon = (champs) => {
  const erreurs = [];

  const erreurNumero = erreurNumeroEtudiant(champs.numeroEtudiant);
  if (erreurNumero) erreurs.push(erreurNumero);

  const erreurDate = erreurDateNaissance(champs.dateNaissance);
  if (erreurDate) erreurs.push(erreurDate);

  if (champs.niveau !== undefined && !NIVEAUX.includes(champs.niveau)) {
    erreurs.push(
      `Niveau invalide (valeurs possibles : ${NIVEAUX.join(", ")}).`,
    );
  }
  if (champs.filiere !== undefined && !hasOwn(FILIERES, champs.filiere)) {
    erreurs.push(
      `Filière invalide (valeurs possibles : ${Object.keys(FILIERES).join(", ")}).`,
    );
  }
  if (
    champs.specialite !== undefined &&
    !SPECIALITES.includes(champs.specialite)
  ) {
    erreurs.push("Spécialité invalide.");
  }

  for (const [champ, max] of Object.entries(LONGUEURS_MAX)) {
    if (champs[champ] !== undefined && champs[champ].length > max) {
      erreurs.push(`Le champ ${champ} ne doit pas dépasser ${max} caractères.`);
    }
  }

  return erreurs;
};

// Profil complet exigé avant soumission / approbation :
// numéro étudiant, date de naissance et profil académique renseignés et cohérents.
const erreursProfilComplet = (etudiant) => {
  const erreurs = [];

  if (estAbsent(etudiant.numeroEtudiant)) {
    erreurs.push("Le numéro étudiant est obligatoire.");
  } else {
    const erreurNumero = erreurNumeroEtudiant(etudiant.numeroEtudiant);
    if (erreurNumero) erreurs.push(erreurNumero);
  }

  if (estAbsent(etudiant.dateNaissance)) {
    erreurs.push("La date de naissance est obligatoire.");
  } else {
    const erreurDate = erreurDateNaissance(etudiant.dateNaissance);
    if (erreurDate) erreurs.push(erreurDate);
  }

  const erreurProfil = erreurProfilAcademique({
    niveau: etudiant.niveau,
    filiere: etudiant.filiere,
    specialite: etudiant.specialite,
  });
  if (erreurProfil) erreurs.push(erreurProfil);

  return erreurs;
};

// Le numéro est-il déjà pris par un autre étudiant ?
const numeroDejaUtilise = async (numeroEtudiant, idUtilisateur) =>
  Boolean(
    await Etudiant.findOne({
      where: { numeroEtudiant, idUtilisateur: { [Op.ne]: idUtilisateur } },
    }),
  );

// Charge le dossier de l'étudiant authentifié (identifiant issu de l'Authentication
// Service, jamais de la saisie). Retourne { etudiant } ou { echec }.
const chargerProfilPropre = async (auth) => {
  const etudiant = await Etudiant.findByPk(auth.user.idUtilisateur);
  if (!etudiant) {
    return {
      echec: fail(
        CODES.INTROUVABLE,
        "Profil introuvable : créez d'abord votre profil.",
      ),
    };
  }
  if (etudiant.actif !== true) {
    return {
      echec: fail(CODES.INACTIF, "Votre dossier étudiant est inactif."),
    };
  }
  return { etudiant };
};

// ========================
// 1. creerEtudiant (étudiant) : crée son propre profil, statut NON_RENSEIGNE
// ========================
const creerEtudiant = async (args) => {
  try {
    const input = args || {};

    const auth = await authenticateWithRole(input.jeton, [ROLES.ETUDIANT]);
    if (!auth.ok) return failFromAuth(auth);

    const interdits = champsInterditsPresents(input);
    if (interdits.length > 0) return failChampsInterdits(interdits);

    // Tous les champs du profil sont facultatifs à la création (brouillon).
    const erreurs = [];
    const champs = extraireChamps(input, CHAMPS_PROFIL, erreurs);
    erreurs.push(...erreursBrouillon(champs));
    if (erreurs.length > 0) {
      return fail(CODES.DONNEES_INVALIDES, erreurs.join(" "));
    }

    // L'identité vient de l'Authentication Service (compte étudiant actif garanti).
    const idUtilisateur = auth.user.idUtilisateur;

    if (await Etudiant.findByPk(idUtilisateur)) {
      return fail(
        CODES.DONNEES_INVALIDES,
        "Un dossier étudiant existe déjà pour cet utilisateur.",
      );
    }
    if (
      champs.numeroEtudiant &&
      (await numeroDejaUtilise(champs.numeroEtudiant, idUtilisateur))
    ) {
      return fail(
        CODES.DONNEES_INVALIDES,
        "Ce numéro étudiant est déjà utilisé.",
      );
    }

    // Affectation automatique de groupe si le profil académique est renseigné
    // à la création (niveau + filiere + specialite valides). Sinon, le groupe
    // sera assigné à la soumission (soumettreProfil).
    const profilAcademiqueComplet =
      champs.niveau && champs.filiere && champs.specialite;

    const etudiant = await sequelize.transaction(async (t) => {
      let groupe = null;
      if (profilAcademiqueComplet) {
        groupe = await assignerGroupe(
          champs.niveau,
          champs.filiere,
          champs.specialite,
          t,
        );
      }

      return Etudiant.create(
        {
          ...champs,
          idUtilisateur,
          groupe,
          statutAcademique: STATUTS.NON_RENSEIGNE,
          motifRefus: null,
          actif: true,
        },
        { transaction: t },
      );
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
    ? {
        erreur: `Le paramètre ${nom} doit être un entier supérieur ou égal à 1.`,
      }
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

    const niveau = filtre(
      "niveau",
      (v) => NIVEAUX.includes(v),
      `Filtre niveau invalide (valeurs : ${NIVEAUX.join(", ")}).`,
    );
    const filiere = filtre(
      "filiere",
      (v) => hasOwn(FILIERES, v),
      `Filtre filière invalide (valeurs : ${Object.keys(FILIERES).join(", ")}).`,
    );
    const specialite = filtre(
      "specialite",
      (v) => SPECIALITES.includes(v),
      "Filtre spécialité invalide.",
    );
    const statutAcademique = filtre(
      "statutAcademique",
      (v) => Object.values(STATUTS).includes(v),
      `Filtre statutAcademique invalide (valeurs : ${Object.values(STATUTS).join(", ")}).`,
    );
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
    if (statutAcademique) where.statutAcademique = statutAcademique;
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
// 4. modifierEtudiant
//    étudiant : son propre profil, uniquement en NON_RENSEIGNE ou REFUSE
//    admin    : champs académiques + réactivation (comportement existant)
// ========================
const modifierParEtudiant = async (input, auth) => {
  // Aucun champ réservé au service ne doit venir d'un étudiant.
  const interdits = champsInterditsPresents(input);
  if (interdits.length > 0) return failChampsInterdits(interdits);

  const { etudiant, echec } = await chargerProfilPropre(auth);
  if (echec) return echec;

  if (!STATUTS_MODIFIABLES.includes(etudiant.statutAcademique)) {
    return fail(
      CODES.NON_AUTORISE,
      `Modification impossible : le profil est au statut ${etudiant.statutAcademique} (modifiable uniquement en ${STATUTS_MODIFIABLES.join(" ou ")}).`,
    );
  }

  const erreurs = [];
  const champs = extraireChamps(input, CHAMPS_PROFIL, erreurs);
  erreurs.push(...erreursBrouillon(champs));
  if (erreurs.length === 0 && Object.keys(champs).length === 0) {
    erreurs.push("Aucune modification demandée.");
  }
  if (erreurs.length > 0) {
    return fail(CODES.DONNEES_INVALIDES, erreurs.join(" "));
  }

  if (
    champs.numeroEtudiant &&
    (await numeroDejaUtilise(champs.numeroEtudiant, etudiant.idUtilisateur))
  ) {
    return fail(
      CODES.DONNEES_INVALIDES,
      "Ce numéro étudiant est déjà utilisé.",
    );
  }

  // Le statut et le motif de refus ne changent pas ici : seuls soumettreProfil
  // et traiterProfil font évoluer le workflow.
  etudiant.set(champs);
  await etudiant.save();

  return ok("Étudiant modifié.", { etudiant: toSoapEtudiant(etudiant) });
};

const modifierParAdmin = async (input) => {
  const erreurs = [];

  const idUtilisateur = parseId(input.idUtilisateur);
  if (idUtilisateur === null) {
    erreurs.push(
      "L'identifiant utilisateur doit être un entier strictement positif.",
    );
  }

  let reactiver = false;
  if (!estAbsent(input.reactiver)) {
    reactiver = parseBooleen(input.reactiver);
    if (reactiver === undefined) {
      erreurs.push("Le paramètre reactiver doit être un booléen.");
    }
  }

  // Seuls niveau, filiere et specialite sont modifiables par l'admin (jamais idUtilisateur / actif
  // / statut : le statut ne change que via traiterProfil).
  const modifications = extraireChamps(input, CHAMPS_ACADEMIQUES, erreurs);
  erreurs.push(...erreursBrouillon(modifications));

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

  // Chargement + affectation + save() : les validations du modèle sont appliquées
  // (cohérence du profil académique pour les statuts EN_ATTENTE et APPROUVE).
  etudiant.set(modifications);

  let reactive = false;
  if (reactiver === true && etudiant.actif !== true) {
    // Le compte d'authentification doit toujours exister, être étudiant et actif.
    const verification = await verifierCompteEtudiant(
      input.jeton,
      idUtilisateur,
    );
    if (!verification.ok) return failFromAuth(verification);
    etudiant.actif = true;
    reactive = true;
  }

  await etudiant.save();

  return ok(reactive ? "Étudiant modifié et réactivé." : "Étudiant modifié.", {
    etudiant: toSoapEtudiant(etudiant),
  });
};

const modifierEtudiant = async (args) => {
  try {
    const input = args || {};

    const auth = await authenticateWithRole(input.jeton, [
      ROLES.ADMIN,
      ROLES.ETUDIANT,
    ]);
    if (!auth.ok) return failFromAuth(auth);

    return auth.user.role === ROLES.ADMIN
      ? await modifierParAdmin(input)
      : await modifierParEtudiant(input, auth);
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
      return fail(
        CODES.INTROUVABLE,
        "Aucun dossier étudiant pour cet identifiant.",
        {
          existe: false,
          actif: false,
        },
      );
    }

    if (etudiant.actif !== true) {
      return fail(
        CODES.INACTIF,
        "Le dossier étudiant existe mais est inactif.",
        {
          existe: true,
          actif: false,
        },
      );
    }

    return ok("Le dossier étudiant existe et est actif.", {
      existe: true,
      actif: true,
    });
  } catch (error) {
    return failFromDbError(error, "verifierExistenceEtudiant");
  }
};

// ========================
// 7. soumettreProfil (étudiant) : NON_RENSEIGNE | REFUSE -> EN_ATTENTE
// ========================
const soumettreProfil = async (args) => {
  try {
    const input = args || {};

    const auth = await authenticateWithRole(input.jeton, [ROLES.ETUDIANT]);
    if (!auth.ok) return failFromAuth(auth);

    // Tout le reste se fait dans une transaction : rechargement du profil
    // (avec verrou de ligne FOR UPDATE), validation, affectation de groupe et
    // sauvegarde sont atomiques. Évite qu'une seconde soumission simultanée du
    // même étudiant ne voie un groupe périmé (Rule 7).
    return await sequelize.transaction(async (t) => {
      const etudiant = await Etudiant.findByPk(auth.user.idUtilisateur, {
        transaction: t,
        lock: t.LOCK.UPDATE,
      });

      if (!etudiant) {
        return fail(
          CODES.INTROUVABLE,
          "Profil introuvable : créez d'abord votre profil.",
        );
      }
      if (etudiant.actif !== true) {
        return fail(CODES.INACTIF, "Votre dossier étudiant est inactif.");
      }

      if (!STATUTS_MODIFIABLES.includes(etudiant.statutAcademique)) {
        return fail(
          CODES.NON_AUTORISE,
          `Soumission impossible : le profil est au statut ${etudiant.statutAcademique} (soumission possible uniquement depuis ${STATUTS_MODIFIABLES.join(" ou ")}).`,
        );
      }

      // Le profil complet est validé avant tout changement de statut.
      const erreurs = erreursProfilComplet(etudiant);
      if (erreurs.length > 0) {
        return fail(
          CODES.DONNEES_INVALIDES,
          `Profil incomplet ou invalide. ${erreurs.join(" ")}`,
        );
      }

      // Affectation automatique du groupe si l'étudiant n'en a pas encore.
      // Rule 7 : un étudiant ayant déjà un groupe le conserve (pas de réaffectation).
      // Rule 8 : un étudiant refusé qui corrige son profil garde son groupe.
      if (!etudiant.groupe) {
        etudiant.groupe = await assignerGroupe(
          etudiant.niveau,
          etudiant.filiere,
          etudiant.specialite,
          t,
        );
      }

      // Une nouvelle soumission (y compris après un refus) efface l'ancien motif de refus.
      etudiant.statutAcademique = STATUTS.EN_ATTENTE;
      etudiant.motifRefus = null;
      await etudiant.save({ transaction: t });

      return ok("Profil soumis pour validation.", {
        etudiant: toSoapEtudiant(etudiant),
      });
    });
  } catch (error) {
    return failFromDbError(error, "soumettreProfil");
  }
};

// ========================
// 8. traiterProfil (admin) : EN_ATTENTE -> APPROUVE | REFUSE
// ========================
const traiterProfil = async (args) => {
  try {
    const input = args || {};

    const auth = await authenticateWithRole(input.jeton, [ROLES.ADMIN]);
    if (!auth.ok) return failFromAuth(auth);

    const erreurs = [];

    const idUtilisateur = parseId(input.idUtilisateur);
    if (idUtilisateur === null) {
      erreurs.push(
        "L'identifiant utilisateur doit être un entier strictement positif.",
      );
    }

    const decision = trimIfString(input.decision);
    if (!DECISIONS.includes(decision)) {
      erreurs.push(`La décision doit être ${DECISIONS.join(" ou ")}.`);
    }

    // Un refus exige un motif non vide ; une approbation efface toujours le motif.
    let motifRefus = null;
    if (decision === STATUTS.REFUSE) {
      const motif = trimIfString(input.motifRefus);
      if (typeof motif !== "string" || motif === "") {
        erreurs.push("Le motif de refus est obligatoire.");
      } else {
        motifRefus = motif;
      }
    }

    if (erreurs.length > 0) {
      return fail(CODES.DONNEES_INVALIDES, erreurs.join(" "));
    }

    const etudiant = await Etudiant.findByPk(idUtilisateur);
    if (!etudiant) return fail(CODES.INTROUVABLE, "Étudiant introuvable.");

    if (etudiant.actif !== true) {
      return fail(
        CODES.INACTIF,
        "Le dossier étudiant est inactif : réactivez-le avant de traiter son profil.",
      );
    }

    if (etudiant.statutAcademique !== STATUTS.EN_ATTENTE) {
      return fail(
        CODES.DONNEES_INVALIDES,
        `Seul un profil ${STATUTS.EN_ATTENTE} peut être traité (statut actuel : ${etudiant.statutAcademique}).`,
      );
    }

    if (decision === STATUTS.APPROUVE) {
      const erreursProfil = erreursProfilComplet(etudiant);
      if (erreursProfil.length > 0) {
        return fail(
          CODES.DONNEES_INVALIDES,
          `Approbation impossible : profil incomplet ou invalide. ${erreursProfil.join(" ")}`,
        );
      }
    }

    etudiant.statutAcademique = decision;
    etudiant.motifRefus = motifRefus;
    await etudiant.save();

    return ok(
      decision === STATUTS.APPROUVE ? "Profil approuvé." : "Profil refusé.",
      {
        etudiant: toSoapEtudiant(etudiant),
      },
    );
  } catch (error) {
    return failFromDbError(error, "traiterProfil");
  }
};

// ========================
// 9 & 10. Vérifications académiques pour le Notes Service (enseignant, admin)
// ========================
// Ces opérations ne renvoient AUCUNE donnée de profil : uniquement des indicateurs
// (valide / éligible + motif) pour les identifiants et le groupe fournis par l'appelant.
// L'authentification reste entièrement déléguée à l'Authentication Service
// (authenticateWithRole) : le jeton de l'enseignant est simplement transmis.
const ROLES_VERIFICATION_ACADEMIQUE = [
  ROLES.ADMIN,
  ROLES.ENSEIGNANT || "enseignant",
];

const MAX_ETUDIANTS_VERIFICATION = 500;

const MOTIFS = Object.freeze({
  OK: "OK",
  INTROUVABLE: "INTROUVABLE",
  INACTIF: "INACTIF",
  NON_APPROUVE: "NON_APPROUVE",
  NON_CORRESPONDANT: "NON_CORRESPONDANT",
});

const CHAMPS_GROUPE = ["niveau", "filiere", "specialite", "groupe"];

// Extrait et valide le groupe académique (4 champs). Retourne { groupe } ou { echec }.
const extraireGroupeAcademique = (input) => {
  const groupe = {};
  for (const nom of CHAMPS_GROUPE) {
    const valeur = trimIfString(input[nom]);
    groupe[nom] = typeof valeur === "string" ? valeur : "";
  }
  const erreur = erreurGroupeAcademique(groupe);
  return erreur ? { echec: fail(CODES.DONNEES_INVALIDES, erreur) } : { groupe };
};

// verifierGroupeAcademique : la combinaison niveau/filière/spécialité/groupe est-elle valide ?
const verifierGroupeAcademique = async (args) => {
  try {
    const input = args || {};

    const auth = await authenticateWithRole(
      input.jeton,
      ROLES_VERIFICATION_ACADEMIQUE,
    );
    if (!auth.ok) return failFromAuth(auth);

    const { echec } = extraireGroupeAcademique(input);
    if (echec) return echec;

    return ok("Groupe académique valide.");
  } catch (error) {
    return failFromDbError(error, "verifierGroupeAcademique");
  }
};

// verifierAppartenanceEtudiants : pour chaque identifiant, l'étudiant existe-t-il, est-il actif,
// APPROUVE et dans le groupe donné (les 4 champs doivent correspondre) ?
// success = true signifie "vérification effectuée" ; le résultat est par étudiant.
const verifierAppartenanceEtudiants = async (args) => {
  try {
    const input = args || {};

    const auth = await authenticateWithRole(
      input.jeton,
      ROLES_VERIFICATION_ACADEMIQUE,
    );
    if (!auth.ok) return failFromAuth(auth);

    const { groupe, echec } = extraireGroupeAcademique(input);
    if (echec) return echec;

    const bruts = [].concat(input.etudiantIds ?? []);
    if (bruts.length === 0) {
      return fail(
        CODES.DONNEES_INVALIDES,
        "Au moins un identifiant étudiant est requis.",
      );
    }
    const ids = [];
    for (const brut of bruts) {
      const id = parseId(brut);
      if (id === null) {
        return fail(
          CODES.DONNEES_INVALIDES,
          "Chaque identifiant étudiant doit être un entier strictement positif.",
        );
      }
      if (!ids.includes(id)) ids.push(id);
    }
    if (ids.length > MAX_ETUDIANTS_VERIFICATION) {
      return fail(
        CODES.DONNEES_INVALIDES,
        `Impossible de vérifier plus de ${MAX_ETUDIANTS_VERIFICATION} étudiants à la fois.`,
      );
    }

    const etudiants = await Etudiant.findAll({
      where: { idUtilisateur: { [Op.in]: ids } },
      attributes: [
        "idUtilisateur",
        "actif",
        "statutAcademique",
        ...CHAMPS_GROUPE,
      ],
    });
    const parId = new Map(etudiants.map((e) => [e.idUtilisateur, e]));

    const resultats = ids.map((id) => {
      const e = parId.get(id);
      let motif = MOTIFS.OK;
      if (!e) motif = MOTIFS.INTROUVABLE;
      else if (e.actif !== true) motif = MOTIFS.INACTIF;
      else if (e.statutAcademique !== STATUTS.APPROUVE)
        motif = MOTIFS.NON_APPROUVE;
      else if (CHAMPS_GROUPE.some((nom) => e[nom] !== groupe[nom]))
        motif = MOTIFS.NON_CORRESPONDANT;
      return { idUtilisateur: id, eligible: motif === MOTIFS.OK, motif };
    });

    return ok("Vérification effectuée.", { resultats });
  } catch (error) {
    return failFromDbError(error, "verifierAppartenanceEtudiants");
  }
};

// ========================
// 11. listerEtudiantsParGroupe (enseignant, admin)
// ========================
// Étudiants du groupe académique donné (les 4 champs doivent correspondre), actifs et APPROUVE.
// La combinaison est validée par extraireGroupeAcademique (config/classes.js : pas de règle dupliquée).
// Seules des données académiques minimales sont renvoyées : l'identité (nom, e-mail...)
// reste dans l'Authentication Service, rattachée par idUtilisateur.
const toSoapEtudiantGroupe = (e) => ({
  idUtilisateur: e.idUtilisateur,
  numeroEtudiant: e.numeroEtudiant ?? "",
  niveau: e.niveau ?? "",
  filiere: e.filiere ?? "",
  specialite: e.specialite ?? "",
  groupe: e.groupe ?? "",
});

const listerEtudiantsParGroupe = async (args) => {
  try {
    const input = args || {};

    const auth = await authenticateWithRole(
      input.jeton,
      ROLES_VERIFICATION_ACADEMIQUE,
    );
    if (!auth.ok) return failFromAuth(auth);

    const { groupe, echec } = extraireGroupeAcademique(input);
    if (echec) return echec;

    const etudiants = await Etudiant.findAll({
      where: {
        ...groupe,
        actif: true,
        statutAcademique: STATUTS.APPROUVE,
      },
      attributes: ["idUtilisateur", "numeroEtudiant", ...CHAMPS_GROUPE],
      order: [
        ["numeroEtudiant", "ASC"],
        ["idUtilisateur", "ASC"],
      ],
    });

    return ok(
      etudiants.length === 0
        ? "Aucun étudiant trouvé pour ce groupe."
        : "Liste des étudiants du groupe.",
      { etudiants: etudiants.map(toSoapEtudiantGroupe) },
    );
  } catch (error) {
    return failFromDbError(error, "listerEtudiantsParGroupe");
  }
};

// ========================
// 12. listerGroupesAcademiques (enseignant, admin)
// ========================
// Retourne les groupes ayant au moins un étudiant actif et APPROUVE.
// Le nombre correspond uniquement aux étudiants éligibles.
const listerGroupesAcademiques = async (args) => {
  try {
    const input = args || {};

    const auth = await authenticateWithRole(
      input.jeton,
      ROLES_VERIFICATION_ACADEMIQUE,
    );
    if (!auth.ok) return failFromAuth(auth);

    const niveau = trimIfString(input.niveau);
    const filiere = trimIfString(input.filiere);
    const specialite = trimIfString(input.specialite);

    if (
      typeof niveau !== "string" ||
      typeof filiere !== "string" ||
      typeof specialite !== "string"
    ) {
      return fail(
        CODES.DONNEES_INVALIDES,
        "Les champs niveau, filiere et specialite sont obligatoires.",
      );
    }

    // Valider le profil académique sans imposer un groupe particulier.
    const erreur = erreurProfilAcademique({
      niveau,
      filiere,
      specialite,
    });

    if (erreur) {
      return fail(CODES.DONNEES_INVALIDES, erreur);
    }

    const groupes = await Etudiant.findAll({
      attributes: [
        "groupe",
        [
          Etudiant.sequelize.fn(
            "COUNT",
            Etudiant.sequelize.col("idUtilisateur"),
          ),
          "nombreEtudiants",
        ],
      ],
      where: {
        niveau,
        filiere,
        specialite,
        actif: true,
        statutAcademique: STATUTS.APPROUVE,
        [Op.and]: [{ groupe: { [Op.ne]: null } }, { groupe: { [Op.ne]: "" } }],
      },
      group: ["groupe"],
      order: [["groupe", "ASC"]],
      raw: true,
    });

    return ok("Liste des groupes académiques.", {
      groupes: groupes.map((item) => ({
        groupe: item.groupe,
        nombreEtudiants: Number(item.nombreEtudiants),
      })),
    });
  } catch (error) {
    return failFromDbError(error, "listerGroupesAcademiques");
  }
};

// ========================
// 13. GetStudentsByClass (enseignant, admin)
// ========================
// Recherche d'étudiants actifs et APPROUVE selon un ou plusieurs critères parmi
// niveau, filiere, specialite et groupe (au moins un). Une valeur inconnue donne une liste vide.
// Les noms de la réponse (succes, totalEtudiants, etudiantsJson) sont ceux de l'opération
// d'origine. Seules les données de ce service sont renvoyées : l'identité (nom, e-mail...)
// reste dans l'Authentication Service, rattachée par idUtilisateur.
const reponseClasse = (succes, code, message, liste = []) => ({
  succes,
  message,
  code,
  totalEtudiants: liste.length,
  etudiantsJson: JSON.stringify(liste),
});

// Le statut du compte appartient à l'Authentication Service (verifierEtudiant), appelé par
// lots pour limiter les appels simultanés. Les comptes désactivés ou introuvables sont écartés.
// Fail closed : si un statut ne peut pas être vérifié, aucune liste n'est renvoyée.
const TAILLE_LOT_VERIFICATION = 10;

const filtrerComptesActifs = async (jeton, etudiants) => {
  const actifs = [];
  for (let i = 0; i < etudiants.length; i += TAILLE_LOT_VERIFICATION) {
    const lot = etudiants.slice(i, i + TAILLE_LOT_VERIFICATION);
    const verifications = await Promise.all(
      lot.map((e) => verifierCompteEtudiant(jeton, e.idUtilisateur)),
    );
    for (const [j, v] of verifications.entries()) {
      if (v.ok) actifs.push(lot[j]);
      else if (v.code !== CODES.INACTIF && v.code !== CODES.INTROUVABLE) {
        return { echec: v.code };
      }
    }
  }
  return { actifs };
};

const GetStudentsByClass = async (args) => {
  try {
    const input = args || {};

    const auth = await authenticateWithRole(
      input.jeton,
      ROLES_VERIFICATION_ACADEMIQUE,
    );
    if (!auth.ok) return reponseClasse(false, auth.code, auth.message);

    const criteres = {};
    for (const nom of CHAMPS_GROUPE) {
      if (estAbsent(input[nom])) continue;
      if (typeof input[nom] !== "string") {
        return reponseClasse(
          false,
          CODES.DONNEES_INVALIDES,
          `Le champ ${nom} doit être une chaîne de caractères.`,
        );
      }
      // Égalité insensible à la casse : jokers échappés, données stockées inchangées.
      criteres[nom] = { [Op.iLike]: escapeLike(input[nom].trim()) };
    }

    if (Object.keys(criteres).length === 0) {
      return reponseClasse(
        false,
        CODES.DONNEES_INVALIDES,
        `Au moins un critère est obligatoire : ${CHAMPS_GROUPE.join(", ")}.`,
      );
    }

    const etudiants = await Etudiant.findAll({
      where: {
        ...criteres,
        actif: true,
        statutAcademique: STATUTS.APPROUVE,
      },
      attributes: ["idUtilisateur", "numeroEtudiant", ...CHAMPS_GROUPE],
      order: [
        ["numeroEtudiant", "ASC"],
        ["idUtilisateur", "ASC"],
      ],
    });

    const { actifs, echec } = await filtrerComptesActifs(input.jeton, etudiants);
    if (echec) {
      return reponseClasse(
        false,
        echec,
        "Impossible de vérifier le statut des comptes étudiants.",
      );
    }

    return reponseClasse(
      true,
      CODES.OK,
      actifs.length === 0 ? "Aucun étudiant trouvé." : "OK",
      actifs.map(toSoapEtudiantGroupe),
    );
  } catch (error) {
    console.error("GetStudentsByClass error:", error.message);
    return reponseClasse(
      false,
      CODES.ERREUR,
      "Échec de la récupération des étudiants.",
    );
  }
};

module.exports = {
  GetStudentsByClass,
  verifierGroupeAcademique,
  listerEtudiantsParGroupe,
  listerGroupesAcademiques,
  verifierAppartenanceEtudiants,
  creerEtudiant,
  obtenirEtudiant,
  listerEtudiants,
  modifierEtudiant,
  supprimerEtudiant,
  verifierExistenceEtudiant,
  soumettreProfil,
  traiterProfil,
};
