// ---------- Le menu ----------
// Le menu de départ vient du fichier menu.js (MENU_PAR_DEFAUT).
// Chaque produit a un nom, un prix, une catégorie,
// et "sauce: true" si on peut choisir une sauce avec.
// On fait des copies ({ ...p }) pour ne jamais modifier MENU_PAR_DEFAUT lui-même.
let menu = MENU_PAR_DEFAUT.produits.map(p => ({ ...p }));

// ---------- Les sauces ----------
// Proposées sous les produits qui ont l'option sauce.
// Modifiable en mode modification.
let sauces = [...MENU_PAR_DEFAUT.sauces];

// ---------- Le nom de la fête ----------
// Affiché en haut de la page et sur le ticket. Modifiable en mode modification.
let nomFete = "Ma fête";

// ---------- Le mode de paiement ----------
// true = on demande Liquide / Bancontact à chaque commande. Réglable en mode modification.
let paiementActive = true;

// ---------- Les catégories ----------
// La liste des catégories, dans l'ordre d'affichage.
// On la garde à part pour pouvoir créer une catégorie encore vide.
let categories = [...MENU_PAR_DEFAUT.categories];

// ======================================================================
// ---------- ÉTAPE 4 : la sauvegarde ----------
// ======================================================================
// Le navigateur peut garder des données grâce à "localStorage" :
// elles restent même si on ferme la page ou qu'on éteint le PC.
// On n'y range que du texte, donc on transforme nos données en JSON.

const CLE_SAUVEGARDE = "caisse-fete";

// Enregistre le menu et les réglages
function donneesASauvegarder() {
  return {
    menu: menu,
    categories: categories,
    sauces: sauces,
    nomFete: nomFete,
    evenements: evenements,
    paiementActive: paiementActive,
    numeroCommande: numeroCommande,
    historique: historique,
    personnesDette: personnesDette,
    journalRemboursements: journalRemboursements,
    ticketsSupprimes: ticketsSupprimes,
    fondsCaisse: fondsCaisse,
  };
}

function sauvegarder() {
  try {
    localStorage.setItem(CLE_SAUVEGARDE, JSON.stringify(donneesASauvegarder()));
  } catch (erreur) {
    console.warn("Sauvegarde impossible :", erreur);
  }
}

// Relit la sauvegarde. Renvoie un objet vide s'il n'y en a pas encore.
function lireSauvegarde() {
  try {
    const texte = localStorage.getItem(CLE_SAUVEGARDE);
    return texte ? JSON.parse(texte) : {};
  } catch (erreur) {
    console.warn("Sauvegarde illisible :", erreur);
    return {};
  }
}

// Au démarrage : on remplace les valeurs d'exemple par celles sauvegardées.
// "??" veut dire : prends la valeur sauvegardée, ou garde l'actuelle s'il n'y en a pas.
const donneesChargees = lireSauvegarde();
menu = donneesChargees.menu ?? menu;
categories = donneesChargees.categories ?? categories;
sauces = donneesChargees.sauces ?? sauces;
nomFete = donneesChargees.nomFete ?? nomFete;
paiementActive = donneesChargees.paiementActive ?? paiementActive;

// Numéro de la prochaine commande (augmente de 1 à chaque impression)
let numeroCommande = donneesChargees.numeroCommande ?? 1;

// Tous les tickets imprimés (gardés aussi dans le navigateur,
// pour ne rien perdre si le dossier n'est pas connecté)
let historique = donneesChargees.historique ?? [];

// ---------- Les événements ----------
// La liste des fêtes / événements. On en choisit un dans la liste
// (mode modification) ou on en crée un nouveau. "nomFete" est l'événement actuel.
let evenements = donneesChargees.evenements ?? [];

// On y ajoute les fêtes déjà présentes dans les tickets et la fête actuelle
historique.forEach(function (ticket) {
  if (!evenements.includes(ticket.fete)) evenements.push(ticket.fete);
});
if (!evenements.includes(nomFete)) evenements.push(nomFete);

// Les personnes à qui on peut mettre une commande en dette (des noms)
let personnesDette = donneesChargees.personnesDette ?? [];

// Ce que chaque personne a déjà remboursé : { "Pierre": 5, "Anna": 2.5 }
// Chaque remboursement est noté séparément, avec sa date :
// [ { nom: "Pierre", montant: 2, date: "2026-12-07T17:30:00.000Z", note: "" }, ... ]
// (un montant négatif est une correction, par exemple après la suppression d'un ticket)
let journalRemboursements = donneesChargees.journalRemboursements ?? [];

// Ancienne version : les remboursements étaient un seul total par personne.
// On les transforme en une ligne du journal, pour ne rien perdre.
if (donneesChargees.remboursements && !donneesChargees.journalRemboursements) {
  Object.keys(donneesChargees.remboursements).forEach(function (nom) {
    const montant = donneesChargees.remboursements[nom];
    if (montant > 0) {
      journalRemboursements.push({ nom: nom, montant: montant, date: null, note: "Remboursements précédents" });
    }
  });
}

// Les tickets supprimés (leur "clé" : date + numéro).
// Sans cette liste, la fusion avec tickets.json ferait revenir un ticket supprimé.
let ticketsSupprimes = donneesChargees.ticketsSupprimes ?? [];

// ---------- Le fond de caisse ----------
// L'argent liquide mis dans la caisse au début de chaque événement :
// { "Marché de noel 2026": 50, "Souper du patro": 100 }
let fondsCaisse = donneesChargees.fondsCaisse ?? {};

// Pendant qu'on finalise une commande en dette : le nom de la personne (sinon null)
let detteEnCours = null;

// L'onglet ouvert à la place de la caisse : null (caisse), "tickets" ou "dettes"
let vueActive = null;

// Le ticket pour lequel on demande "Supprimer ?" dans l'onglet Tickets
let ticketASupprimerVue = null;

// Chaque ticket retient le nom de la fête au moment de l'impression.
// Les anciens tickets (d'avant cette option) reçoivent le nom actuel.
historique.forEach(function (ticket) {
  if (!ticket.fete) ticket.fete = nomFete;
});

// ---------- La commande en cours ----------
// Chaque ligne : { produit: (un produit du menu), sauce: "Ketchup" ou "", quantite: 2 }
let commande = [];

// On récupère la div où mettre les boutons
const zoneProduits = document.getElementById("produits");

// ---------- Mode modification de la liste de produits ----------
// false = mode caisse (on prend les commandes)
// true  = mode modification (on change les produits)
let modeEdition = false;

// Nom de la catégorie où le formulaire "ajouter un produit" est ouvert
// (null = aucun formulaire ouvert)
let categorieEnAjout = null;

// Le produit en cours de modification (null = aucun)
let produitEnModif = null;

// La catégorie dont on est en train de changer le nom (null = aucune)
let categorieEnRenommage = null;

const btnModifier = document.getElementById("btn-modifier");

// Le bouton : pour ENTRER en mode modification il faut le code,
// pour en SORTIR ("Terminer") on passe directement.
btnModifier.addEventListener("click", function () {
  if (modeEdition) {
    changerMode(false);
  } else {
    demanderCode(() => changerMode(true), "Pour modifier les produits.");
  }
});

// Passe en mode modification (actif = true) ou en mode caisse (actif = false)
function changerMode(actif) {
  modeEdition = actif;
  if (!actif) deverrouilleJusqua = 0; // "Terminer" reverrouille tout

  // Ajoute ou enlève la classe "edition" sur le body (pour le CSS)
  document.body.classList.toggle("edition", modeEdition);

  // Change le texte du bouton
  btnModifier.textContent = modeEdition ? "Terminer" : "Modifier les produits";

  categorieEnAjout = null; // on ferme un éventuel formulaire ouvert
  produitEnModif = null;
  categorieEnRenommage = null;

  // On redessine les produits (le formulaire apparaît ou disparaît)
  afficherProduits();
}

// ---------- Le code d'accès au mode modification ----------
// Attention : ce code est lisible par quelqu'un qui ouvre script.js.
// Il protège des erreurs de manipulation, pas d'un vrai pirate.
const CODE_ACCES = "7022";

const fenetreCode = document.getElementById("fenetre-code");
const pointsCode = document.querySelectorAll("#points-code span");
const messageCode = document.getElementById("message-code");
const clavierCode = document.getElementById("clavier-code");

// Les chiffres tapés jusqu'ici
let codeTape = "";

// Ce qu'on fera quand le bon code sera tapé (modifier, supprimer un ticket, rembourser...)
let actionApresCode = null;

// Après un bon code, on ne le redemande pas pendant 5 minutes
// (pratique pour faire plusieurs remboursements d'affilée)
const DUREE_DEVERROUILLAGE = 5 * 60 * 1000; // en millisecondes
let deverrouilleJusqua = 0;

// Demande le code, puis fait "action". Si le code a été tapé il y a moins
// de 5 minutes, on fait l'action tout de suite.
function demanderCode(action, raison) {
  if (Date.now() < deverrouilleJusqua) {
    action();
    return;
  }
  actionApresCode = action;
  document.getElementById("raison-code").textContent = raison || "";
  ouvrirClavierCode();
}

// Crée les touches du clavier : 1 à 9, puis effacer, 0, et une case vide
["1", "2", "3", "4", "5", "6", "7", "8", "9", "⌫", "0"].forEach(function (touche) {
  const bouton = document.createElement("button");
  bouton.type = "button";
  bouton.className = "touche-code";
  bouton.textContent = touche;
  bouton.addEventListener("click", function () {
    if (touche === "⌫") {
      effacerChiffre();
    } else {
      taperChiffre(touche);
    }
  });
  clavierCode.appendChild(bouton);
});

function ouvrirClavierCode() {
  codeTape = "";
  messageCode.textContent = "";
  afficherPointsCode();
  fenetreCode.hidden = false;
}

function fermerClavierCode() {
  fenetreCode.hidden = true;
  actionApresCode = null; // "Annuler" : on oublie l'action demandée
}

// Remplit les ronds selon le nombre de chiffres tapés
function afficherPointsCode() {
  pointsCode.forEach(function (point, i) {
    point.classList.toggle("rempli", i < codeTape.length);
  });
}

function taperChiffre(chiffre) {
  if (codeTape.length >= 4) return;
  codeTape += chiffre;
  messageCode.textContent = "";
  afficherPointsCode();

  // 4 chiffres : on vérifie
  if (codeTape.length === 4) {
    if (codeTape === CODE_ACCES) {
      const action = actionApresCode;
      fermerClavierCode();
      deverrouilleJusqua = Date.now() + DUREE_DEVERROUILLAGE;
      if (action) action();
    } else {
      messageCode.textContent = "Code incorrect";
      fenetreCode.querySelector(".fenetre-code").classList.add("secoue");
      // On laisse voir les 4 ronds un instant, puis on recommence
      setTimeout(function () {
        fenetreCode.querySelector(".fenetre-code").classList.remove("secoue");
        codeTape = "";
        afficherPointsCode();
      }, 500);
    }
  }
}

function effacerChiffre() {
  codeTape = codeTape.slice(0, -1); // enlève le dernier caractère
  afficherPointsCode();
}

document.getElementById("btn-annuler-code").addEventListener("click", fermerClavierCode);

// On peut aussi taper le code au clavier de l'ordinateur
document.addEventListener("keydown", function (evenement) {
  if (fenetreCode.hidden) return; // seulement quand la fenêtre est ouverte

  if (evenement.key >= "0" && evenement.key <= "9") {
    taperChiffre(evenement.key);
  } else if (evenement.key === "Backspace") {
    effacerChiffre();
  } else if (evenement.key === "Escape") {
    fermerClavierCode();
  }
});

// ---------- ÉTAPE 1 : afficher la liste des produits ----------

// Transforme un nombre en prix lisible : 2.5 -> "2,50 €"
function formatPrix(prix) {
  return prix.toFixed(2).replace(".", ",") + " €";
}

// Affiche tous les produits du menu, rangés par catégorie
function afficherProduits() {
  zoneProduits.innerHTML = ""; // on vide la zone avant de tout redessiner

  // Chaque changement du menu se termine par un nouvel affichage :
  // c'est donc le bon moment pour sauvegarder
  sauvegarder();

  // En mode modification, le champ "Nom de la fête" tout en haut
  if (modeEdition) {
    zoneProduits.appendChild(creerFormulaireNomFete());
    zoneProduits.appendChild(creerReglagePaiement());
    zoneProduits.appendChild(creerReglageDossier());
    zoneProduits.appendChild(creerBlocImportExport());
  }

  categories.forEach(function (categorie) {
    const produitsDeLaCategorie = menu.filter(produit => produit.categorie === categorie);

    // En mode caisse, on n'affiche pas les catégories vides
    if (produitsDeLaCategorie.length === 0 && !modeEdition) {
      return; // dans un forEach, return passe à la catégorie suivante
    }

    // Le titre de la catégorie
    // (ou le formulaire pour la renommer si on a cliqué dessus en mode modification)
    if (modeEdition && categorie === categorieEnRenommage) {
      zoneProduits.appendChild(creerFormulaireRenommage(categorie));
    } else {
      const titre = document.createElement("h3");
      titre.textContent = categorie;

      if (modeEdition) {
        titre.className = "titre-modifiable";
        titre.title = "Renommer " + categorie;
        titre.addEventListener("click", function () {
          categorieEnRenommage = categorie;
          afficherProduits();
        });
      }

      zoneProduits.appendChild(titre);
    }

    // Un conteneur pour les boutons de cette catégorie
    const grille = document.createElement("div");
    grille.className = "grille-produits";

    // Un bouton (ou une case en mode modification) par produit.
    // Le produit en cours de modification est remplacé par le formulaire.
    produitsDeLaCategorie.forEach(function (produit) {
      if (modeEdition && produit === produitEnModif) {
        grille.appendChild(creerFormulaireProduit(categorie, produit));
      } else {
        grille.appendChild(creerCaseProduit(produit));
      }
    });

    // En mode modification : une case en plus à la fin pour ajouter un produit
    if (modeEdition) {
      if (categorieEnAjout === categorie) {
        grille.appendChild(creerFormulaireProduit(categorie));
      } else {
        grille.appendChild(creerCaseAjout(categorie));
      }
    }

    zoneProduits.appendChild(grille);
  });

  // En mode modification, on ajoute le formulaire de nouvelle catégorie
  // et la gestion de la liste des sauces
  if (modeEdition) {
    zoneProduits.appendChild(creerFormulaireCategorie());
    zoneProduits.appendChild(creerGestionSauces());
  }
}

// ---------- Une case produit ----------

// En mode caisse : un bouton qu'on clique pour commander.
// En mode modification : une case avec une croix pour supprimer.
function creerCaseProduit(produit) {
  // Un bouton ne peut pas contenir un autre bouton (la croix),
  // donc en mode modification la case est une simple div.
  const caseProduit = document.createElement(modeEdition ? "div" : "button");
  caseProduit.className = "produit";

  const nom = document.createElement("span");
  nom.className = "produit-nom";
  nom.textContent = produit.nom;

  const prix = document.createElement("span");
  prix.className = "produit-prix";
  prix.textContent = formatPrix(produit.prix);

  caseProduit.appendChild(nom);
  caseProduit.appendChild(prix);

  // En mode modification, une petite étiquette montre l'option sauce
  if (modeEdition && produit.sauce) {
    const etiquette = document.createElement("span");
    etiquette.className = "etiquette-sauce";
    etiquette.textContent = "Sauce";
    caseProduit.appendChild(etiquette);
  }

  if (modeEdition) {
    // Un clic sur la case ouvre le formulaire de modification
    caseProduit.title = "Modifier " + produit.nom;
    caseProduit.addEventListener("click", function () {
      produitEnModif = produit;
      categorieEnAjout = null; // un seul formulaire ouvert à la fois
      afficherProduits();
    });

    // La croix de suppression, en haut à droite de la case
    const croix = document.createElement("button");
    croix.className = "btn-supprimer";
    croix.textContent = "×";
    croix.title = "Supprimer " + produit.nom;
    croix.addEventListener("click", function (evenement) {
      // La croix est dans la case : sans ça, le clic ouvrirait aussi la modification
      evenement.stopPropagation();
      supprimerProduit(produit);
    });
    caseProduit.appendChild(croix);

    // Les flèches ← → pour déplacer le produit dans sa catégorie
    const fleches = document.createElement("div");
    fleches.className = "fleches";

    const gauche = document.createElement("button");
    gauche.className = "btn-fleche";
    gauche.textContent = "←";
    gauche.title = "Déplacer vers la gauche";

    const droite = document.createElement("button");
    droite.className = "btn-fleche";
    droite.textContent = "→";
    droite.title = "Déplacer vers la droite";

    gauche.addEventListener("click", function (evenement) {
      evenement.stopPropagation(); // ne pas ouvrir la modification
      deplacerProduit(produit, -1);
    });
    droite.addEventListener("click", function (evenement) {
      evenement.stopPropagation();
      deplacerProduit(produit, +1);
    });

    // On grise la flèche inutile pour le premier et le dernier produit
    const memeCategorie = menu.filter(p => p.categorie === produit.categorie);
    gauche.disabled = memeCategorie[0] === produit;
    droite.disabled = memeCategorie[memeCategorie.length - 1] === produit;

    fleches.append(gauche, droite);
    caseProduit.appendChild(fleches);
  } else {
    // Mode caisse avec option sauce : une liste déroulante sous le bouton.
    // Un select ne peut pas aller DANS un bouton, donc on emballe les deux dans une div.
    let choixSauce = null;
    if (produit.sauce) {
      choixSauce = document.createElement("select");
      choixSauce.className = "choix-sauce";

      const sansSauce = document.createElement("option");
      sansSauce.value = "";
      sansSauce.textContent = "Sans sauce";
      choixSauce.appendChild(sansSauce);

      sauces.forEach(function (s) {
        const option = document.createElement("option");
        option.value = s;
        option.textContent = s;
        choixSauce.appendChild(option);
      });
    }

    // Un clic ajoute le produit à la commande
    // (1 unité, ou le nombre tapé dans la case Quantité, avec la sauce choisie)
    caseProduit.addEventListener("click", function () {
      const sauce = choixSauce ? choixSauce.value : "";
      ajouterALaCommande(produit, lireQuantite(), sauce);
      if (choixSauce) choixSauce.value = ""; // on revient à "Sans sauce"
    });

    if (choixSauce) {
      const conteneur = document.createElement("div");
      conteneur.className = "produit-avec-sauce";
      conteneur.append(caseProduit, choixSauce);
      return conteneur;
    }
  }

  return caseProduit;
}

// ---------- Déplacer un produit (flèches) ----------

// Échange le produit avec son voisin de la même catégorie.
// sens = -1 : vers la gauche, sens = +1 : vers la droite
function deplacerProduit(produit, sens) {
  // Les produits de la catégorie, dans l'ordre d'affichage
  const memeCategorie = menu.filter(p => p.categorie === produit.categorie);
  const position = memeCategorie.indexOf(produit);
  const voisin = memeCategorie[position + sens];

  if (!voisin) return; // déjà tout au début ou tout à la fin

  // On échange leurs places dans le tableau "menu"
  const i = menu.indexOf(produit);
  const j = menu.indexOf(voisin);
  menu[i] = voisin;
  menu[j] = produit;

  afficherProduits();
}

// Retire un produit du menu puis redessine
function supprimerProduit(produit) {
  const position = menu.indexOf(produit);
  if (position !== -1) {
    menu.splice(position, 1); // splice(position, 1) enlève 1 élément à cette position
  }
  afficherProduits();
}

// ---------- Ajouter ou modifier un produit (mode modification) ----------

// La case "+" à la fin d'une catégorie
function creerCaseAjout(categorie) {
  const caseAjout = document.createElement("button");
  caseAjout.className = "produit case-ajout";
  caseAjout.textContent = "+";
  caseAjout.title = "Ajouter un produit dans " + categorie;
  caseAjout.addEventListener("click", function () {
    categorieEnAjout = categorie; // on ouvre le formulaire dans cette catégorie
    produitEnModif = null;        // un seul formulaire ouvert à la fois
    afficherProduits();
  });
  return caseAjout;
}

// Le petit formulaire, utilisé pour les deux cas :
//   - produit absent : il remplace la case "+" pour AJOUTER un produit
//   - produit donné  : il remplace la case du produit pour le MODIFIER
function creerFormulaireProduit(categorie, produit = null) {
  const formulaire = document.createElement("form");
  formulaire.className = "produit form-produit";

  const champNom = document.createElement("input");
  champNom.type = "text";
  champNom.placeholder = "Nom";
  if (produit) champNom.value = produit.nom; // pré-rempli en modification

  const champPrix = document.createElement("input");
  champPrix.type = "text";
  champPrix.inputMode = "decimal"; // clavier chiffres sur téléphone
  champPrix.placeholder = "Prix (ex : 2,50)";
  if (produit) champPrix.value = produit.prix.toFixed(2).replace(".", ",");

  // En modification seulement : une liste pour changer la catégorie du produit
  const choixCategorie = document.createElement("select");
  categories.forEach(function (c) {
    const option = document.createElement("option");
    option.value = c;
    option.textContent = c;
    choixCategorie.appendChild(option);
  });
  choixCategorie.value = categorie;

  // La case à cocher "Avec sauce"
  const labelSauce = document.createElement("label");
  labelSauce.className = "option-sauce";
  const caseSauce = document.createElement("input");
  caseSauce.type = "checkbox";
  caseSauce.checked = produit ? produit.sauce : false;
  labelSauce.append(caseSauce, " Avec sauce"); // cliquer sur le texte coche aussi

  const message = document.createElement("p");
  message.className = "form-message";

  const btnAjouter = document.createElement("button");
  btnAjouter.type = "submit";
  btnAjouter.textContent = produit ? "Enregistrer" : "Ajouter";

  const btnAnnuler = document.createElement("button");
  btnAnnuler.type = "button"; // type "button" : ne déclenche pas le submit
  btnAnnuler.textContent = "Annuler";
  btnAnnuler.addEventListener("click", function () {
    categorieEnAjout = null;
    produitEnModif = null;
    afficherProduits();
  });

  formulaire.append(champNom, champPrix);
  if (produit) formulaire.append(choixCategorie);
  formulaire.append(labelSauce, message, btnAjouter, btnAnnuler);

  formulaire.addEventListener("submit", function (evenement) {
    evenement.preventDefault();

    const erreur = produit
      ? modifierProduit(produit, champNom.value, champPrix.value, choixCategorie.value, caseSauce.checked)
      : ajouterProduit(champNom.value, champPrix.value, categorie, caseSauce.checked);

    if (erreur) {
      message.textContent = erreur;
    } else {
      categorieEnAjout = null;
      produitEnModif = null;
      afficherProduits();
    }
  });

  // On place le curseur dans le champ Nom dès que le formulaire est affiché
  setTimeout(() => champNom.focus(), 0);

  return formulaire;
}

// Vérifie le nom et le prix saisis.
// Renvoie { erreur } si quelque chose ne va pas, sinon { nom, prix } nettoyés.
// "produitIgnore" : en modification, le produit lui-même ne compte pas comme doublon.
function verifierProduit(nom, prixTexte, categorie, produitIgnore = null) {
  nom = nom.trim();
  // On accepte la virgule comme séparateur : "2,50" devient "2.50"
  const prix = parseFloat(prixTexte.replace(",", "."));

  if (nom === "") {
    return { erreur: "Écris un nom." };
  }
  if (isNaN(prix) || prix < 0) {
    return { erreur: "Écris un prix valide." };
  }

  const existeDeja = menu.some(p =>
    p !== produitIgnore &&
    p.categorie === categorie &&
    p.nom.toLowerCase() === nom.toLowerCase()
  );
  if (existeDeja) {
    return { erreur: "« " + nom + " » existe déjà ici." };
  }

  return { nom: nom, prix: prix };
}

// Ajoute un produit au menu.
// Renvoie un message d'erreur, ou null si tout s'est bien passé.
function ajouterProduit(nom, prixTexte, categorie, avecSauce) {
  const resultat = verifierProduit(nom, prixTexte, categorie);
  if (resultat.erreur) return resultat.erreur;

  menu.push({ nom: resultat.nom, prix: resultat.prix, categorie: categorie, sauce: avecSauce });
  return null;
}

// Change le nom, le prix, la catégorie et l'option sauce d'un produit existant.
// Renvoie un message d'erreur, ou null si tout s'est bien passé.
function modifierProduit(produit, nom, prixTexte, nouvelleCategorie, avecSauce) {
  const resultat = verifierProduit(nom, prixTexte, nouvelleCategorie, produit);
  if (resultat.erreur) return resultat.erreur;

  produit.nom = resultat.nom;
  produit.prix = resultat.prix;
  produit.sauce = avecSauce;

  // S'il change de catégorie, on le met à la fin de sa nouvelle catégorie
  if (nouvelleCategorie !== produit.categorie) {
    produit.categorie = nouvelleCategorie;
    menu.splice(menu.indexOf(produit), 1);
    menu.push(produit);
  }
  return null;
}

// ---------- Ajouter une catégorie (mode modification) ----------

// Crée le petit formulaire : un champ texte + un bouton
function creerFormulaireCategorie() {
  const formulaire = document.createElement("form");
  formulaire.className = "form-categorie";

  const champ = document.createElement("input");
  champ.type = "text";
  champ.placeholder = "Nouvelle catégorie (ex : Desserts)";

  const bouton = document.createElement("button");
  bouton.type = "submit";
  bouton.textContent = "Ajouter la catégorie";

  const message = document.createElement("p");
  message.className = "form-message";

  formulaire.appendChild(champ);
  formulaire.appendChild(bouton);
  formulaire.appendChild(message);

  // "submit" se déclenche au clic sur le bouton OU avec la touche Entrée
  formulaire.addEventListener("submit", function (evenement) {
    evenement.preventDefault(); // empêche la page de se recharger

    const erreur = ajouterCategorie(champ.value);
    if (erreur) {
      message.textContent = erreur;
      champ.focus();
    } else {
      afficherProduits(); // redessine avec la nouvelle catégorie
    }
  });

  return formulaire;
}

// Ajoute une catégorie au tableau.
// Renvoie un message d'erreur, ou null si tout s'est bien passé.
function ajouterCategorie(nom) {
  nom = nom.trim(); // enlève les espaces au début et à la fin

  if (nom === "") {
    return "Écris un nom de catégorie.";
  }

  // On compare sans tenir compte des majuscules : "boisson" = "Boisson"
  const existeDeja = categories.some(c => c.toLowerCase() === nom.toLowerCase());
  if (existeDeja) {
    return "La catégorie « " + nom + " » existe déjà.";
  }

  categories.push(nom);
  return null;
}

// ---------- Choisir ou créer un événement (mode modification) ----------

// ---------- Calcul de la caisse ----------
function fondCaisse(nomEvenement) {
  return fondsCaisse[nomEvenement] || 0;
}

// Ce que la caisse doit contenir en liquide pour un événement :
// fond de départ + ventes payées en liquide + remboursements de dettes reçus pendant l'événement.
// (Bancontact et dettes n'entrent pas dans la caisse. Sans choix de paiement, on compte du liquide.)
function bilanCaisse(nomEvenement) {
  const fond = fondCaisse(nomEvenement);
  let liquide = 0;
  historique.forEach(function (t) {
    if (t.fete === nomEvenement && !t.dette && (t.paiement === "Liquide" || !t.paiement)) {
      liquide += t.total;
    }
  });
  let remboursements = 0;
  journalRemboursements.forEach(function (r) {
    // Les corrections (montants négatifs) ne sortent pas d'argent de la caisse
    if (r.fete === nomEvenement && r.montant > 0) remboursements += r.montant;
  });
  const arrondi = x => Math.round(x * 100) / 100;
  return {
    fond: arrondi(fond),
    liquide: arrondi(liquide),
    remboursements: arrondi(remboursements),
    attendu: arrondi(fond + liquide + remboursements),
  };
}

// Le réglage du fond de caisse de l'événement actuel (mode modification)
function creerReglageFondCaisse() {
  const formulaire = document.createElement("form");
  formulaire.className = "form-nouvel-evenement form-fond-caisse";

  const label = document.createElement("label");
  label.textContent = "Fond de caisse au début :";

  const champ = document.createElement("input");
  champ.type = "text";
  champ.inputMode = "decimal";
  champ.id = "champ-fond-caisse";
  label.htmlFor = champ.id;
  champ.placeholder = "0,00";
  champ.value = fondCaisse(nomFete) ? String(fondCaisse(nomFete)).replace(".", ",") : "";

  const bouton = document.createElement("button");
  bouton.type = "submit";
  bouton.textContent = "Enregistrer";

  const caisse = bilanCaisse(nomFete);
  const info = document.createElement("p");
  info.className = "form-message message-ok info-caisse";
  info.textContent = "Début : " + formatPrix(caisse.fond) + " · Fin attendue : " + formatPrix(caisse.attendu) +
    " (dont " + formatPrix(caisse.liquide) + " de ventes en liquide" +
    (caisse.remboursements ? " et " + formatPrix(caisse.remboursements) + " de remboursements" : "") + ")";

  formulaire.addEventListener("submit", function (evenement) {
    evenement.preventDefault();
    const texte = champ.value.trim().replace(",", ".");
    if (texte !== "" && !/^\d+(\.\d{1,2})?$/.test(texte)) {
      info.className = "form-message info-caisse";
      info.textContent = "Écris un montant valide (ex. 50 ou 50,50).";
      return;
    }
    fondsCaisse[nomFete] = texte === "" ? 0 : Number(texte);
    sauvegarder();
    ecrireFichierTickets();
    afficherProduits(); // redessine avec le nouveau calcul
  });

  formulaire.append(label, champ, bouton, info);
  return formulaire;
}

function creerFormulaireNomFete() {
  const bloc = document.createElement("div");
  bloc.className = "form-categorie form-nom-fete"; // même style que les autres

  // La liste déroulante des événements existants
  const label = document.createElement("label");
  label.textContent = "Événement :";

  const liste = document.createElement("select");
  liste.id = "choix-evenement";
  label.htmlFor = liste.id;
  evenements.forEach(function (nom) {
    const option = document.createElement("option");
    option.value = nom;
    option.textContent = nom;
    liste.appendChild(option);
  });
  liste.value = nomFete;

  // Changer d'événement dans la liste
  liste.addEventListener("change", function () {
    changerEvenement(liste.value);
    afficherProduits(); // le fond de caisse affiché est celui du nouvel événement
  });

  // Créer un nouvel événement
  const formulaire = document.createElement("form");
  formulaire.className = "form-nouvel-evenement";

  const champ = document.createElement("input");
  champ.type = "text";
  champ.placeholder = "Nouvel événement (ex : Souper de Noël)";

  const bouton = document.createElement("button");
  bouton.type = "submit";
  bouton.textContent = "Créer";

  formulaire.append(champ, bouton);

  const message = document.createElement("p");
  message.className = "form-message";

  formulaire.addEventListener("submit", function (evenement) {
    evenement.preventDefault();
    const nom = champ.value.trim();

    if (nom === "") {
      message.className = "form-message";
      message.textContent = "Écris le nom du nouvel événement.";
      return;
    }
    if (evenements.some(e => e.toLowerCase() === nom.toLowerCase())) {
      message.className = "form-message";
      message.textContent = "« " + nom + " » existe déjà : choisis-le dans la liste.";
      return;
    }

    evenements.push(nom);
    changerEvenement(nom);
    afficherProduits(); // redessine la liste avec le nouvel événement sélectionné
  });

  bloc.append(label, liste, formulaire, message, creerReglageFondCaisse());
  return bloc;
}

// Passe à un autre événement : les prochains tickets seront à son nom
function changerEvenement(nom) {
  nomFete = nom;
  afficherNomFete();
  afficherHistorique(); // l'historique ne montre que les tickets de l'événement
  sauvegarder();
}

// Met le nom de la fête dans le titre de la page et l'onglet du navigateur
function afficherNomFete() {
  document.getElementById("titre-fete").textContent = nomFete;
  document.title = nomFete + " – Caisse";
}

afficherNomFete();

// ---------- Réglage du mode de paiement (mode modification) ----------

// Une case à cocher pour activer ou non le choix Liquide / Bancontact
function creerReglagePaiement() {
  const label = document.createElement("label");
  label.className = "option-sauce reglage-paiement"; // même style que "Avec sauce"

  const caseACocher = document.createElement("input");
  caseACocher.type = "checkbox";
  caseACocher.checked = paiementActive;
  caseACocher.addEventListener("change", function () {
    paiementActive = caseACocher.checked;
    sauvegarder();
    afficherZonePaiement();
  });

  label.append(caseACocher, " Demander le mode de paiement (Liquide / Bancontact)");
  return label;
}

// ---------- Importer / exporter le menu (mode modification) ----------
// Format du fichier .json (le même que menu-exemple.json) :
// {
//   "categories": ["Boissons", "Snacks"],
//   "sauces": ["Ketchup", "Mayonnaise"],
//   "produits": [ { "nom": "Frites", "prix": 2.5, "categorie": "Snacks", "sauce": true }, ... ]
// }

// Le menu d'avant le dernier import, pour pouvoir annuler (null = rien à annuler)
let menuAvantImport = null;
let messageImport = ""; // message affiché sous les boutons

function creerBlocImportExport() {
  const bloc = document.createElement("div");
  bloc.className = "reglage-dossier bloc-import";

  // Un vrai champ "fichier", caché : le joli bouton clique dessus à sa place
  const champFichier = document.createElement("input");
  champFichier.type = "file";
  champFichier.accept = ".json,application/json";
  champFichier.hidden = true;
  champFichier.addEventListener("change", function () {
    if (champFichier.files.length > 0) importerMenu(champFichier.files[0]);
  });

  const btnImporter = document.createElement("button");
  btnImporter.type = "button";
  btnImporter.textContent = "Importer un menu (.json)";
  btnImporter.addEventListener("click", () => champFichier.click());

  const btnExporter = document.createElement("button");
  btnExporter.type = "button";
  btnExporter.className = "btn-telecharger";
  btnExporter.textContent = "Exporter le menu";
  btnExporter.addEventListener("click", exporterMenu);

  // Sauvegarde complète : tout (menu, réglages, tickets, dettes) dans un seul fichier
  const champRestaurer = document.createElement("input");
  champRestaurer.type = "file";
  champRestaurer.accept = ".json,application/json";
  champRestaurer.hidden = true;
  champRestaurer.addEventListener("change", function () {
    if (champRestaurer.files.length > 0) restaurerSauvegarde(champRestaurer.files[0]);
  });

  const btnSauvegarde = document.createElement("button");
  btnSauvegarde.type = "button";
  btnSauvegarde.textContent = "Sauvegarde complète";
  btnSauvegarde.addEventListener("click", telechargerSauvegarde);

  const btnRestaurer = document.createElement("button");
  btnRestaurer.type = "button";
  btnRestaurer.className = "btn-telecharger";
  btnRestaurer.textContent = "Restaurer une sauvegarde";
  btnRestaurer.addEventListener("click", () => champRestaurer.click());

  bloc.append(champFichier, btnImporter, btnExporter, champRestaurer, btnSauvegarde, btnRestaurer);

  if (menuAvantImport) {
    const btnAnnuler = document.createElement("button");
    btnAnnuler.type = "button";
    btnAnnuler.className = "btn-telecharger";
    btnAnnuler.textContent = "Annuler l'import";
    btnAnnuler.addEventListener("click", annulerImport);
    bloc.appendChild(btnAnnuler);
  }

  const message = document.createElement("p");
  message.className = "form-message";
  message.textContent = messageImport;
  bloc.appendChild(message);

  return bloc;
}

// Lit le fichier choisi, vérifie son contenu et remplace le menu
function importerMenu(fichier) {
  const lecteur = new FileReader();

  lecteur.onload = function () {
    let donnees;
    try {
      donnees = JSON.parse(lecteur.result);
    } catch (erreur) {
      messageImport = "Ce fichier n'est pas un JSON valide.";
      afficherProduits();
      return;
    }

    const erreur = verifierMenuImporte(donnees);
    if (erreur) {
      messageImport = erreur;
      afficherProduits();
      return;
    }

    // On garde une copie de l'ancien menu pour "Annuler l'import"
    menuAvantImport = { menu: menu, categories: categories, sauces: sauces };

    // Les produits, nettoyés
    menu = donnees.produits.map(p => ({
      nom: String(p.nom).trim(),
      prix: Number(p.prix),
      categorie: String(p.categorie).trim(),
      sauce: p.sauce === true,
    }));

    // Les catégories : celles du fichier, plus celles utilisées par un produit et oubliées
    categories = Array.isArray(donnees.categories) ? donnees.categories.map(String) : [];
    menu.forEach(function (p) {
      if (!categories.includes(p.categorie)) categories.push(p.categorie);
    });

    // Les sauces : celles du fichier, sinon on garde les actuelles
    if (Array.isArray(donnees.sauces)) sauces = donnees.sauces.map(String);

    messageImport = "Menu importé : " + menu.length + " produits dans " + categories.length + " catégories.";
    nouvelleCommande(); // l'ancienne commande parle d'anciens produits
    afficherProduits(); // redessine (et sauvegarde)
  };

  lecteur.readAsText(fichier);
}

// Renvoie un message d'erreur si le fichier ne ressemble pas à un menu, sinon null
function verifierMenuImporte(donnees) {
  if (!donnees || !Array.isArray(donnees.produits)) {
    return "Le fichier doit contenir une liste « produits ».";
  }
  for (const p of donnees.produits) {
    if (!p || typeof p.nom !== "string" || p.nom.trim() === "") {
      return "Un produit n'a pas de nom.";
    }
    if (typeof p.prix !== "number" || isNaN(p.prix) || p.prix < 0) {
      return "Le prix de « " + p.nom + " » n'est pas valide (exemple : 2.5).";
    }
    if (typeof p.categorie !== "string" || p.categorie.trim() === "") {
      return "« " + p.nom + " » n'a pas de catégorie.";
    }
  }
  return null;
}

function annulerImport() {
  menu = menuAvantImport.menu;
  categories = menuAvantImport.categories;
  sauces = menuAvantImport.sauces;
  menuAvantImport = null;
  messageImport = "Import annulé, l'ancien menu est revenu.";
  nouvelleCommande();
  afficherProduits();
}

// ---------- Sauvegarde complète et restauration ----------
// Télécharge TOUT dans un fichier : à faire avant de vider le navigateur,
// de changer de PC, ou simplement de temps en temps.
function telechargerSauvegarde() {
  const contenu = { type: "sauvegarde-caisse", date: new Date().toISOString(), ...donneesASauvegarder() };
  const jour = new Date().toISOString().slice(0, 10);
  const blob = new Blob([JSON.stringify(contenu, null, 2)], { type: "application/json" });
  const lien = document.createElement("a");
  lien.href = URL.createObjectURL(blob);
  lien.download = "sauvegarde-caisse-" + jour + ".json";
  lien.click();
  URL.revokeObjectURL(lien.href);
  messageImport = "Sauvegarde téléchargée (dossier Téléchargements).";
  afficherProduits();
}

// Restaure une sauvegarde complète (ou récupère les tickets d'un tickets.json).
// Le menu et les réglages sont remplacés (on peut annuler) ;
// les tickets, dettes et remboursements sont AJOUTÉS : rien n'est perdu.
function restaurerSauvegarde(fichier) {
  const lecteur = new FileReader();
  lecteur.onload = function () {
    messageImport = restaurerTexte(lecteur.result);
    afficherProduits();
  };
  lecteur.readAsText(fichier);
}

// Renvoie le message à afficher
function restaurerTexte(texte) {
  let source;
  try {
    source = JSON.parse(texte);
  } catch (erreur) {
    return "Ce fichier n'est pas un JSON valide.";
  }
  if (!source || typeof source !== "object") return "Ce fichier n'est pas une sauvegarde.";

  const estSauvegarde = Array.isArray(source.menu);
  const estTickets = Array.isArray(source.fetes) || Array.isArray(source.tickets);
  if (!estSauvegarde && !estTickets) {
    return "Ce fichier n'est ni une sauvegarde complète, ni un tickets.json.";
  }

  let morceaux = [];
  if (estSauvegarde) {
    const erreur = verifierMenuImporte({ produits: source.menu });
    if (erreur) return "Sauvegarde abîmée : " + erreur;
    menuAvantImport = { menu: menu, categories: categories, sauces: sauces };
    menu = source.menu.map(p => ({ ...p }));
    categories = Array.isArray(source.categories) ? source.categories.map(String) : [];
    menu.forEach(p => { if (!categories.includes(p.categorie)) categories.push(p.categorie); });
    if (Array.isArray(source.sauces)) sauces = source.sauces.map(String);
    if (typeof source.paiementActive === "boolean") paiementActive = source.paiementActive;
    if (typeof source.nomFete === "string" && source.nomFete) {
      nomFete = source.nomFete;
      if (!evenements.includes(nomFete)) evenements.push(nomFete);
      afficherNomFete();
    }
    morceaux.push("menu de " + menu.length + " produits");
  }

  const ajouts = fusionnerDonnees(source);
  morceaux.push(ajouts.tickets + " ticket(s) et " + ajouts.remboursements + " remboursement(s) ajoutés");

  nouvelleCommande();
  sauvegarder();
  ecrireFichierTickets();
  rafraichirVues();
  return (estSauvegarde ? "Sauvegarde restaurée : " : "Tickets récupérés : ") + morceaux.join(", ") + ".";
}

// Télécharge le menu actuel en menu.json (pour le garder ou le modifier)
function exporterMenu() {
  const contenu = { categories: categories, sauces: sauces, produits: menu };
  const blob = new Blob([JSON.stringify(contenu, null, 2)], { type: "application/json" });
  const lien = document.createElement("a");
  lien.href = URL.createObjectURL(blob);
  lien.download = "menu.json";
  lien.click();
  URL.revokeObjectURL(lien.href);
}

// ---------- La liste des sauces (mode modification) ----------

// Un bloc avec chaque sauce (et sa croix) + un champ pour en ajouter une
function creerGestionSauces() {
  const bloc = document.createElement("div");
  bloc.className = "gestion-sauces";

  const titre = document.createElement("h3");
  titre.textContent = "Sauces";
  bloc.appendChild(titre);

  // Les sauces existantes, en petites pastilles
  const liste = document.createElement("div");
  liste.className = "liste-sauces";

  if (sauces.length === 0) {
    liste.textContent = "Aucune sauce pour l'instant.";
  }

  sauces.forEach(function (sauce) {
    const pastille = document.createElement("span");
    pastille.className = "pastille-sauce";
    pastille.textContent = sauce;

    const croix = document.createElement("button");
    croix.className = "btn-supprimer-sauce";
    croix.textContent = "×";
    croix.title = "Supprimer " + sauce;
    croix.addEventListener("click", function () {
      sauces = sauces.filter(s => s !== sauce);
      afficherProduits();
    });

    pastille.appendChild(croix);
    liste.appendChild(pastille);
  });
  bloc.appendChild(liste);

  // Le formulaire pour ajouter une sauce
  const formulaire = document.createElement("form");
  formulaire.className = "form-categorie"; // même style que l'ajout de catégorie

  const champ = document.createElement("input");
  champ.type = "text";
  champ.placeholder = "Nouvelle sauce (ex : Américaine)";

  const bouton = document.createElement("button");
  bouton.type = "submit";
  bouton.textContent = "Ajouter la sauce";

  const message = document.createElement("p");
  message.className = "form-message";

  formulaire.append(champ, bouton, message);

  formulaire.addEventListener("submit", function (evenement) {
    evenement.preventDefault();
    const erreur = ajouterSauce(champ.value);
    if (erreur) {
      message.textContent = erreur;
    } else {
      afficherProduits();
    }
  });

  bloc.appendChild(formulaire);
  return bloc;
}

// Ajoute une sauce à la liste.
// Renvoie un message d'erreur, ou null si tout s'est bien passé.
function ajouterSauce(nom) {
  nom = nom.trim();
  if (nom === "") {
    return "Écris un nom de sauce.";
  }
  if (sauces.some(s => s.toLowerCase() === nom.toLowerCase())) {
    return "La sauce « " + nom + " » existe déjà.";
  }
  sauces.push(nom);
  return null;
}

// ---------- Renommer une catégorie (mode modification) ----------

// Le formulaire qui remplace le titre : champ + Enregistrer / Annuler
function creerFormulaireRenommage(categorie) {
  const formulaire = document.createElement("form");
  formulaire.className = "form-renommage";

  const champ = document.createElement("input");
  champ.type = "text";
  champ.value = categorie;

  const btnEnregistrer = document.createElement("button");
  btnEnregistrer.type = "submit";
  btnEnregistrer.textContent = "Enregistrer";

  const btnAnnuler = document.createElement("button");
  btnAnnuler.type = "button";
  btnAnnuler.textContent = "Annuler";
  btnAnnuler.addEventListener("click", function () {
    categorieEnRenommage = null;
    afficherProduits();
  });

  const message = document.createElement("p");
  message.className = "form-message";

  formulaire.append(champ, btnEnregistrer, btnAnnuler, message);

  formulaire.addEventListener("submit", function (evenement) {
    evenement.preventDefault();
    const erreur = renommerCategorie(categorie, champ.value);
    if (erreur) {
      message.textContent = erreur;
    } else {
      categorieEnRenommage = null;
      afficherProduits();
    }
  });

  // Curseur dans le champ, texte sélectionné pour pouvoir retaper directement
  setTimeout(() => champ.select(), 0);

  return formulaire;
}

// Change le nom d'une catégorie, partout où il est utilisé.
// Renvoie un message d'erreur, ou null si tout s'est bien passé.
function renommerCategorie(ancienNom, nouveauNom) {
  nouveauNom = nouveauNom.trim();

  if (nouveauNom === "") {
    return "Écris un nom de catégorie.";
  }
  if (nouveauNom === ancienNom) {
    return null; // rien à changer
  }

  // Doublon avec une AUTRE catégorie ? ("Boisson" -> "boisson" reste permis)
  const existeDeja = categories.some(c =>
    c !== ancienNom && c.toLowerCase() === nouveauNom.toLowerCase()
  );
  if (existeDeja) {
    return "La catégorie « " + nouveauNom + " » existe déjà.";
  }

  // 1. Dans la liste des catégories (on garde la même position)
  categories[categories.indexOf(ancienNom)] = nouveauNom;

  // 2. Dans chaque produit de cette catégorie
  menu.forEach(function (produit) {
    if (produit.categorie === ancienNom) {
      produit.categorie = nouveauNom;
    }
  });

  // 3. Si le formulaire "ajouter un produit" était ouvert dans cette catégorie
  if (categorieEnAjout === ancienNom) {
    categorieEnAjout = nouveauNom;
  }

  return null;
}

// On affiche les produits dès que la page est chargée
afficherProduits();

// ======================================================================
// ---------- ÉTAPE 2 : la commande et le total ----------
// ======================================================================

const champQuantite = document.getElementById("quantite");
const listeCommande = document.getElementById("lignes-commande");
const affichageTotal = document.getElementById("total");
const messageCommande = document.getElementById("message-commande");

// Lit la case Quantité : vide ou invalide = 1.
// Après lecture, on vide la case pour que le clic suivant ajoute 1.
function lireQuantite() {
  const valeur = parseInt(champQuantite.value, 10);
  champQuantite.value = "";
  if (isNaN(valeur) || valeur < 1) {
    return 1;
  }
  return valeur;
}

// Ajoute "quantite" unités d'un produit à la commande
function ajouterALaCommande(produit, quantite, sauce = "") {
  // Le même produit AVEC LA MÊME SAUCE est-il déjà dans la commande ?
  // (Frites Ketchup et Frites Mayonnaise font deux lignes différentes)
  const ligne = commande.find(l => l.produit === produit && l.sauce === sauce);

  if (ligne) {
    ligne.quantite += quantite;              // oui : on augmente la quantité
  } else {
    commande.push({ produit: produit, sauce: sauce, quantite: quantite }); // non : nouvelle ligne
  }

  afficherCommande();
}

// Change la quantité d'une ligne. À 0 ou moins, la ligne est retirée.
function changerQuantite(ligne, nouvelleQuantite) {
  if (nouvelleQuantite <= 0) {
    commande = commande.filter(l => l !== ligne);
  } else {
    ligne.quantite = nouvelleQuantite;
  }
  afficherCommande();
}

// Le total = la somme de (prix × quantité) de chaque ligne
function calculerTotal() {
  let total = 0;
  commande.forEach(function (ligne) {
    total += ligne.produit.prix * ligne.quantite;
  });
  return total;
}

// Redessine la liste de la commande et le total
function afficherCommande() {
  listeCommande.innerHTML = "";

  if (commande.length === 0) {
    const vide = document.createElement("li");
    vide.className = "commande-vide";
    vide.textContent = "Clique sur un produit pour l'ajouter.";
    listeCommande.appendChild(vide);
  }

  commande.forEach(function (ligne) {
    const li = document.createElement("li");
    li.className = "ligne";

    const nom = document.createElement("span");
    nom.className = "ligne-nom";
    nom.textContent = ligne.produit.nom;

    // La sauce, en petit sous le nom
    if (ligne.sauce) {
      const sauce = document.createElement("small");
      sauce.className = "ligne-sauce";
      sauce.textContent = ligne.sauce;
      nom.appendChild(sauce);
    }

    // Bouton −
    const moins = document.createElement("button");
    moins.className = "btn-qte";
    moins.textContent = "−";
    moins.addEventListener("click", () => changerQuantite(ligne, ligne.quantite - 1));

    // La quantité, modifiable au clavier
    const qte = document.createElement("input");
    qte.className = "ligne-qte";
    qte.type = "number";
    qte.min = "0";
    qte.value = ligne.quantite;
    // "change" se déclenche quand on valide (Entrée) ou quitte le champ
    qte.addEventListener("change", function () {
      const valeur = parseInt(qte.value, 10);
      changerQuantite(ligne, isNaN(valeur) ? 0 : valeur);
    });

    // Bouton +
    const plus = document.createElement("button");
    plus.className = "btn-qte";
    plus.textContent = "+";
    plus.addEventListener("click", () => changerQuantite(ligne, ligne.quantite + 1));

    // Le sous-total de la ligne
    const sousTotal = document.createElement("span");
    sousTotal.className = "ligne-prix";
    sousTotal.textContent = formatPrix(ligne.produit.prix * ligne.quantite);

    li.append(nom, moins, qte, plus, sousTotal);
    listeCommande.appendChild(li);
  });

  affichageTotal.textContent = formatPrix(calculerTotal());
}

// Nouvelle commande : on vide tout
function nouvelleCommande() {
  commande = [];
  champQuantite.value = "";
  messageCommande.textContent = "";
  choisirPaiement("Liquide"); // chaque nouvelle commande repart sur Liquide
  afficherCommande();
}

document.getElementById("btn-nouvelle").addEventListener("click", nouvelleCommande);

// Affichage de départ (commande vide)
afficherCommande();

// ---------- Le mode de paiement ----------

const zonePaiement = document.getElementById("zone-paiement");
const boutonsPaiement = document.querySelectorAll(".btn-paiement");

// "Liquide" ou "Bancontact" pour la commande en cours
let modePaiement = "Liquide";

// Sélectionne un mode de paiement et met le bon bouton en surbrillance
function choisirPaiement(mode) {
  modePaiement = mode;
  boutonsPaiement.forEach(function (bouton) {
    // classList.toggle(classe, condition) : ajoute si vrai, enlève si faux
    bouton.classList.toggle("actif", bouton.dataset.paiement === mode);
  });
}

boutonsPaiement.forEach(function (bouton) {
  bouton.addEventListener("click", function () {
    choisirPaiement(bouton.dataset.paiement); // data-paiement="..." dans le HTML
  });
});

// Affiche ou cache l'encart selon le réglage
function afficherZonePaiement() {
  zonePaiement.style.display = paiementActive ? "" : "none";
}

choisirPaiement("Liquide");
afficherZonePaiement();

// ======================================================================
// ---------- ÉTAPE 3 : l'impression du ticket ----------
// ======================================================================

const zoneTicket = document.getElementById("ticket");

// (le numéro de commande "numeroCommande" est déclaré en haut du fichier,
//  avec la sauvegarde, car sauvegarder() en a besoin dès le début)

// Petite fonction pour créer un élément avec une classe et un texte
function creerElement(balise, classe, texte) {
  const element = document.createElement(balise);
  if (classe) element.className = classe;
  if (texte !== undefined) element.textContent = texte;
  return element;
}

// Remplit le ticket avec la commande en cours
function remplirTicket() {
  zoneTicket.innerHTML = "";

  // En-tête : nom de la fête, date et heure, numéro
  const maintenant = new Date().toLocaleString("fr-BE", {
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
  zoneTicket.appendChild(creerElement("div", "ticket-titre", nomFete));
  zoneTicket.appendChild(creerElement("div", "ticket-centre", maintenant));
  zoneTicket.appendChild(creerElement("div", "ticket-numero", "Commande n° " + numeroCommande));
  zoneTicket.appendChild(creerElement("div", "ticket-separateur"));

  // Une ligne par produit : "2 x Frites ........ 5,00 €"
  commande.forEach(function (ligne) {
    const div = creerElement("div", "ticket-ligne");
    div.appendChild(creerElement("span", "", ligne.quantite + " x " + ligne.produit.nom));
    div.appendChild(creerElement("span", "ticket-prix", formatPrix(ligne.produit.prix * ligne.quantite)));
    zoneTicket.appendChild(div);

    // La sauce, en dessous et décalée
    if (ligne.sauce) {
      zoneTicket.appendChild(creerElement("div", "ticket-sauce", "+ " + ligne.sauce));
    }
  });

  // Le total
  zoneTicket.appendChild(creerElement("div", "ticket-separateur"));
  const total = creerElement("div", "ticket-ligne ticket-total");
  total.appendChild(creerElement("span", "", "TOTAL"));
  total.appendChild(creerElement("span", "ticket-prix", formatPrix(calculerTotal())));
  zoneTicket.appendChild(total);

  // Le mode de paiement (seulement si l'option est activée)
  if (detteEnCours) {
    zoneTicket.appendChild(creerElement("div", "ticket-numero", "DETTE : " + detteEnCours));
  } else if (paiementActive) {
    zoneTicket.appendChild(creerElement("div", "", "Paiement : " + modePaiement));
  }

  zoneTicket.appendChild(creerElement("div", "ticket-centre ticket-merci", "Merci !"));
}

// Règle la taille du papier : 58 mm de large et juste la hauteur du ticket,
// pour que l'imprimante ne sorte pas un long morceau de papier blanc.
function reglerTaillePapier() {
  // On affiche le ticket un instant hors de l'écran pour mesurer sa hauteur
  zoneTicket.classList.add("mesure");
  const hauteurPx = zoneTicket.offsetHeight;
  zoneTicket.classList.remove("mesure");

  // 96 pixels = 1 pouce = 25,4 mm
  const hauteurMm = Math.ceil(hauteurPx * 25.4 / 96) + 5;

  // On crée (ou remplace) une balise style avec la règle @page
  let style = document.getElementById("style-page");
  if (!style) {
    style = document.createElement("style");
    style.id = "style-page";
    document.head.appendChild(style);
  }
  style.textContent = "@page { size: 58mm " + hauteurMm + "mm; margin: 0; }";
}

// Le bouton Imprimer
document.getElementById("btn-imprimer").addEventListener("click", function () {
  if (commande.length === 0) {
    messageCommande.textContent = "La commande est vide.";
    return;
  }
  finaliserCommande(null);
});

// Imprime, enregistre et termine la commande.
// nomDette : le nom de la personne si c'est une dette, sinon null
function finaliserCommande(nomDette) {
  detteEnCours = nomDette;

  remplirTicket();
  reglerTaillePapier();
  window.print(); // ouvre la fenêtre d'impression du navigateur

  // Quand la fenêtre d'impression est fermée, le code continue ici :
  // on enregistre le ticket, on passe au numéro suivant
  // et on démarre une nouvelle commande
  enregistrerTicket();
  numeroCommande++;
  sauvegarder(); // garde le numéro et l'historique si on recharge la page
  ecrireFichierTickets();
  nouvelleCommande();
  afficherHistorique();

  detteEnCours = null;
}

// ======================================================================
// ---------- Les 5 derniers tickets (sous la commande) ----------
// ======================================================================

const listeHistorique = document.getElementById("liste-historique");

// Le ticket pour lequel on demande "Supprimer ?" (null = aucun)
let ticketASupprimer = null;

// Transforme la date enregistrée en heure lisible : "17:42"
function formatHeure(dateTexte) {
  return new Date(dateTexte).toLocaleTimeString("fr-BE", { hour: "2-digit", minute: "2-digit" });
}

function afficherHistorique() {
  listeHistorique.innerHTML = "";

  // Seulement les tickets de l'événement actuel
  const ticketsFete = historique.filter(t => t.fete === nomFete);

  if (ticketsFete.length === 0) {
    listeHistorique.appendChild(creerElement("li", "commande-vide", "Aucun ticket pour cet événement."));
    return;
  }

  // Les 5 derniers, du plus récent au plus ancien
  // slice(-5) prend les 5 derniers, reverse() inverse l'ordre
  const derniers = ticketsFete.slice(-5).reverse();

  derniers.forEach(function (ticket) {
    const li = creerElement("li", "ligne-historique");
    li.appendChild(creerElement("span", "historique-numero", "N° " + ticket.numero));
    li.appendChild(creerElement("span", "historique-heure", formatHeure(ticket.date)));

    if (ticket === ticketASupprimer) {
      // Confirmation, pour éviter de supprimer par erreur
      // Si c'est une dette, on le dit clairement avant de supprimer
      const question = ticket.dette
        ? "Dette de " + ticket.dette + " (" + formatPrix(ticket.total) + ") : supprimer ? "
        : "Supprimer ? ";
      const confirmation = creerElement("span", "historique-confirmation", question);

      const oui = creerElement("button", "btn-oui", "Oui");
      oui.addEventListener("click", () => demanderCode(() => supprimerTicket(ticket), "Pour supprimer le ticket n° " + ticket.numero + "."));

      const non = creerElement("button", "btn-non", "Non");
      non.addEventListener("click", function () {
        ticketASupprimer = null;
        afficherHistorique();
      });

      confirmation.append(oui, non);
      li.appendChild(confirmation);
    } else {
      const croix = creerElement("button", "btn-supprimer-ticket", "×");
      croix.title = "Supprimer le ticket n° " + ticket.numero;
      croix.addEventListener("click", function () {
        ticketASupprimer = ticket;
        afficherHistorique();
      });
      li.appendChild(croix);
    }

    listeHistorique.appendChild(li);
  });
}

// Retire un ticket de l'historique, puis sauvegarde et met à jour tickets.json
function supprimerTicket(ticket) {
  historique = historique.filter(t => t !== ticket);
  // On retient qu'il est supprimé, pour qu'il ne revienne pas depuis tickets.json
  const cle = cleTicket(ticket);
  if (!ticketsSupprimes.includes(cle)) ticketsSupprimes.push(cle);
  ticketASupprimer = null;
  ticketASupprimerVue = null;

  // Vérification des dettes : si le ticket était une dette, le dû de la
  // personne baisse. Si elle avait déjà remboursé plus que son nouveau dû,
  // on ramène le remboursement au dû (sinon on aurait un remboursement "en trop").
  let info = "Ticket n° " + ticket.numero + " supprimé.";
  if (ticket.dette) {
    const nom = ticket.dette;
    const du = totalDette(nom);
    info = "Ticket n° " + ticket.numero + " supprimé : la dette de " + nom +
           " passe à " + formatPrix(resteDette(nom)) + ".";
    const enTrop = Math.round((totalRembourse(nom) - du) * 100) / 100;
    if (enTrop > 0) {
      // On note une correction dans le journal plutôt que d'effacer quoi que ce soit
      journalRemboursements.push({
        nom: nom,
        montant: -enTrop,
        date: new Date().toISOString(),
        note: "Correction : ticket n° " + ticket.numero + " supprimé",
      });
      info = "Ticket n° " + ticket.numero + " supprimé : " + nom +
             " avait remboursé " + formatPrix(enTrop) + " de trop, " +
             "une correction a été notée dans son historique (à lui rendre).";
    }
  }
  document.getElementById("info-historique").textContent = info;
  document.getElementById("info-tickets").textContent = info;

  sauvegarder();
  ecrireFichierTickets();
  afficherHistorique();
  if (vueActive === "tickets") afficherTickets();
  if (vueActive === "dettes") afficherDettes();
}

afficherHistorique();

// ======================================================================
// ---------- Enregistrement des tickets dans un dossier (tickets.json) ----------
// ======================================================================
// Une page web ne peut pas écrire n'importe où sur le PC.
// Avec Chrome ou Edge, on peut choisir UNE FOIS un dossier :
// la page a ensuite le droit d'y écrire le fichier tickets.json.

// Le dossier choisi (null tant qu'aucun dossier n'est choisi)
let dossierTickets = null;

const zoneEtatDossier = document.getElementById("etat-dossier");

// Transforme la commande en cours en "fiche" et l'ajoute à l'historique
function enregistrerTicket() {
  historique.push({
    fete: nomFete, // le nom de la fête À CE MOMENT-LÀ (ne change plus ensuite)
    numero: numeroCommande,
    date: new Date().toISOString(), // ex : "2026-12-07T16:30:00.000Z"
    paiement: detteEnCours ? "Dette" : (paiementActive ? modePaiement : null),
    dette: detteEnCours, // le nom de la personne, ou null
    lignes: commande.map(ligne => ({
      nom: ligne.produit.nom,
      categorie: ligne.produit.categorie,
      sauce: ligne.sauce,
      quantite: ligne.quantite,
      prixUnitaire: ligne.produit.prix,
      sousTotal: ligne.produit.prix * ligne.quantite,
    })),
    total: calculerTotal(),
  });
}

// --- Mémoriser le dossier choisi ---
// Un dossier ne peut pas aller dans localStorage (ce n'est pas du texte),
// on utilise donc IndexedDB, l'autre mémoire du navigateur.
function ouvrirBase() {
  return new Promise(function (resoudre, rejeter) {
    const requete = indexedDB.open("caisse-fete", 1);
    requete.onupgradeneeded = () => requete.result.createObjectStore("reglages");
    requete.onsuccess = () => resoudre(requete.result);
    requete.onerror = () => rejeter(requete.error);
  });
}

async function memoriserDossier(dossier) {
  const base = await ouvrirBase();
  base.transaction("reglages", "readwrite").objectStore("reglages").put(dossier, "dossier");
}

async function relireDossier() {
  const base = await ouvrirBase();
  return new Promise(function (resoudre) {
    const requete = base.transaction("reglages").objectStore("reglages").get("dossier");
    requete.onsuccess = () => resoudre(requete.result || null);
    requete.onerror = () => resoudre(null);
  });
}

// --- Choisir le dossier ---
async function choisirDossier() {
  if (!window.showDirectoryPicker) {
    afficherErreurDossier(
      "Ce navigateur ne permet pas de choisir un dossier. " +
      "Ouvre index.html avec Google Chrome ou Microsoft Edge, " +
      "ou utilise le bouton « Télécharger tickets.json »."
    );
    return;
  }

  let dossierChoisi;
  try {
    // Ouvre la fenêtre Windows pour choisir un dossier
    dossierChoisi = await window.showDirectoryPicker({ id: "tickets", mode: "readwrite" });
  } catch (erreur) {
    // AbortError = on a fermé la fenêtre sans choisir : ce n'est pas une erreur
    if (erreur.name !== "AbortError") {
      afficherErreurDossier("Impossible d'ouvrir le dossier (" + erreur.name + " : " + erreur.message + ")");
      console.error(erreur);
    }
    return;
  }

  dossierTickets = dossierChoisi;
  try {
    await memoriserDossier(dossierTickets);
  } catch (erreur) {
    console.warn("Le dossier ne sera pas retenu au prochain démarrage :", erreur);
  }
  await ecrireFichierTickets();
  if (modeEdition) afficherProduits(); // met à jour le réglage affiché
}

// Affiche un message d'erreur sous la commande ET dans le mode modification
function afficherErreurDossier(texte) {
  zoneEtatDossier.hidden = false;
  zoneEtatDossier.className = "etat-alerte";
  zoneEtatDossier.textContent = texte;
  ajouterBoutonTelecharger(zoneEtatDossier);

  const messageReglage = document.getElementById("message-dossier");
  if (messageReglage) messageReglage.textContent = texte;
}

// --- Solution de secours : télécharger tickets.json ---
// Le fichier arrive dans le dossier Téléchargements, comme n'importe quel téléchargement.
function telechargerTickets() {
  const contenu = contenuFichierTickets();
  const blob = new Blob([JSON.stringify(contenu, null, 2)], { type: "application/json" });
  const lien = document.createElement("a");
  lien.href = URL.createObjectURL(blob);
  lien.download = "tickets.json";
  lien.click();
  URL.revokeObjectURL(lien.href);
}

function ajouterBoutonTelecharger(parent) {
  const bouton = document.createElement("button");
  bouton.type = "button";
  bouton.className = "btn-telecharger";
  bouton.textContent = "Télécharger tickets.json";
  bouton.addEventListener("click", telechargerTickets);
  parent.appendChild(bouton);
}

// --- Vérifier qu'on a le droit d'écrire ---
// Après un redémarrage, le navigateur redemande l'autorisation (au clic).
async function aLaPermission(demander) {
  if (!dossierTickets) return false;
  const options = { mode: "readwrite" };
  if ((await dossierTickets.queryPermission(options)) === "granted") return true;
  if (demander) return (await dossierTickets.requestPermission(options)) === "granted";
  return false;
}

// --- Le contenu de tickets.json : les tickets regroupés par fête ---
// Résultat :
// {
//   "misAJour": "...",
//   "fetes": [
//     {
//       "nom": "Souper du patro", "nombreTickets": 12, "total": 85.5,
//       "articles": [ { "nom": "Frites", "quantite": 20, "total": 50 }, ... ],
//       "tickets": [...]
//     },
//     ...
//   ]
// }
function contenuFichierTickets() {
  const fetes = [];

  historique.forEach(function (ticket) {
    // La fête de ce ticket existe-t-elle déjà dans la liste ?
    let fete = fetes.find(f => f.nom === ticket.fete);
    if (!fete) {
      fete = { nom: ticket.fete, nombreTickets: 0, total: 0, articles: [], dettes: [], tickets: [] };
      fetes.push(fete);
    }
    fete.tickets.push(ticket);
    fete.nombreTickets++;
    // Arrondi au centime (les nombres à virgule de JavaScript font parfois 8.000000001)
    fete.total = Math.round((fete.total + ticket.total) * 100) / 100;

    // On additionne chaque produit vendu (sans tenir compte de la sauce)
    ticket.lignes.forEach(function (ligne) {
      let article = fete.articles.find(a => a.nom === ligne.nom);
      if (!article) {
        article = { nom: ligne.nom, quantite: 0, total: 0 };
        fete.articles.push(article);
      }
      article.quantite += ligne.quantite;
      article.total = Math.round((article.total + ligne.sousTotal) * 100) / 100;
    });

    // Les dettes : le total dû par chaque personne
    if (ticket.dette) {
      let dette = fete.dettes.find(d => d.nom === ticket.dette);
      if (!dette) {
        dette = { nom: ticket.dette, total: 0 };
        fete.dettes.push(dette);
      }
      dette.total = Math.round((dette.total + ticket.total) * 100) / 100;
    }
  });

  // Les articles les plus vendus en premier
  fetes.forEach(fete => fete.articles.sort((a, b) => b.quantite - a.quantite));

  // La caisse de chaque fête : fond de départ et argent liquide attendu à la fin
  fetes.forEach(function (fete) {
    const caisse = bilanCaisse(fete.nom);
    fete.caisse = {
      fond: caisse.fond,
      ventesLiquide: caisse.liquide,
      remboursementsLiquide: caisse.remboursements,
      attenduFin: caisse.attendu,
    };
  });

  // Le bilan des dettes de chaque personne, toutes fêtes confondues
  const bilanDettes = personnesDette.map(nom => ({
    nom: nom,
    du: totalDette(nom),
    rembourse: totalRembourse(nom),
    reste: resteDette(nom),
    historique: mouvementsDette(nom), // chaque ticket et chaque remboursement, dans l'ordre
  }));

  return {
    misAJour: new Date().toISOString(),
    bilanDettes: bilanDettes,
    fetes: fetes,
    // Ce qu'il faut en plus pour tout pouvoir récupérer depuis ce fichier
    donnees: {
      personnesDette: personnesDette,
      evenements: evenements,
      journalRemboursements: journalRemboursements,
      ticketsSupprimes: ticketsSupprimes,
      fondsCaisse: fondsCaisse,
    },
  };
}

// ---------- Fusion (tickets.json, sauvegarde complète) ----------
// Un ticket est reconnu par sa date + son numéro
function cleTicket(ticket) {
  return ticket.date + "#" + ticket.numero;
}

// Trouve les tickets dans un fichier, quel que soit son format
function ticketsDuFichier(source) {
  if (Array.isArray(source.historique)) return source.historique; // sauvegarde complète
  if (Array.isArray(source.fetes)) { // tickets.json
    const liste = [];
    source.fetes.forEach(function (fete) {
      (Array.isArray(fete.tickets) ? fete.tickets : []).forEach(function (t) {
        liste.push({ ...t, fete: t.fete || fete.nom });
      });
    });
    return liste;
  }
  if (Array.isArray(source.tickets)) { // très ancien tickets.json
    return source.tickets.map(t => ({ ...t, fete: t.fete || source.fete || nomFete }));
  }
  return [];
}

// Ajoute ce qui manque (tickets, remboursements, personnes, événements).
// Ne supprime et ne modifie rien de ce qu'on a déjà, sauf les tickets
// que le fichier marque comme supprimés.
// Renvoie le nombre d'éléments ajoutés : { tickets, remboursements }.
function fusionnerDonnees(source) {
  const ajouts = { tickets: 0, remboursements: 0 };
  if (!source || typeof source !== "object") return ajouts;
  const extra = source.donnees || source;

  // 1) Les tickets supprimés ailleurs
  if (Array.isArray(extra.ticketsSupprimes)) {
    extra.ticketsSupprimes.forEach(function (cle) {
      if (typeof cle === "string" && !ticketsSupprimes.includes(cle)) ticketsSupprimes.push(cle);
    });
    historique = historique.filter(t => !ticketsSupprimes.includes(cleTicket(t)));
  }

  // 2) Les tickets manquants
  const dejaLa = new Set(historique.map(cleTicket));
  ticketsDuFichier(source).forEach(function (t) {
    if (!t || !Array.isArray(t.lignes) || typeof t.total !== "number" || !t.date) return;
    const cle = cleTicket(t);
    if (dejaLa.has(cle) || ticketsSupprimes.includes(cle)) return;
    historique.push({ ...t, fete: t.fete || nomFete });
    dejaLa.add(cle);
    ajouts.tickets++;
  });
  historique.sort((a, b) => String(a.date).localeCompare(String(b.date)));

  // 3) Les remboursements manquants
  const cleRemb = r => r.nom + "|" + r.date + "|" + r.montant + "|" + (r.note || "");
  const rembDejaLa = new Set(journalRemboursements.map(cleRemb));
  let remboursementsSource = Array.isArray(extra.journalRemboursements) ? extra.journalRemboursements : [];
  // Ancien tickets.json (sans "donnees") : on retrouve les remboursements dans le bilan des dettes
  if (!Array.isArray(extra.journalRemboursements) && Array.isArray(source.bilanDettes)) {
    remboursementsSource = [];
    source.bilanDettes.forEach(function (personne) {
      (Array.isArray(personne.historique) ? personne.historique : []).forEach(function (m) {
        if (m && m.type === "remboursement" && typeof m.montant === "number") {
          remboursementsSource.push({
            nom: personne.nom,
            montant: -m.montant,
            date: m.date ?? null,
            note: m.libelle === "Remboursement" ? "" : (m.libelle || ""),
          });
        }
      });
    });
  }
  remboursementsSource.forEach(function (r) {
    if (!r || typeof r.nom !== "string" || typeof r.montant !== "number") return;
    if (rembDejaLa.has(cleRemb(r))) return;
    const copie = { nom: r.nom, montant: r.montant, date: r.date ?? null, note: r.note || "" };
    if (typeof r.fete === "string") copie.fete = r.fete;
    journalRemboursements.push(copie);
    rembDejaLa.add(cleRemb(r));
    ajouts.remboursements++;
  });

  // 4) Les personnes et les événements
  const noms = (Array.isArray(extra.personnesDette) ? extra.personnesDette : [])
    .concat(historique.filter(t => t.dette).map(t => t.dette))
    .concat(journalRemboursements.map(r => r.nom));
  noms.forEach(function (nom) {
    if (typeof nom === "string" && nom && !personnesDette.includes(nom)) personnesDette.push(nom);
  });
  (Array.isArray(extra.evenements) ? extra.evenements : [])
    .concat(historique.map(t => t.fete))
    .forEach(function (nom) {
      if (typeof nom === "string" && nom && !evenements.includes(nom)) evenements.push(nom);
    });

  // 5) Les fonds de caisse qu'on n'a pas encore
  if (extra.fondsCaisse && typeof extra.fondsCaisse === "object") {
    Object.keys(extra.fondsCaisse).forEach(function (nom) {
      const montant = extra.fondsCaisse[nom];
      if (!(nom in fondsCaisse) && typeof montant === "number" && montant >= 0) fondsCaisse[nom] = montant;
    });
  }

  // 6) Le prochain numéro de commande ne doit pas réutiliser un numéro existant
  historique.forEach(function (t) {
    if (typeof t.numero === "number" && t.numero >= numeroCommande) numeroCommande = t.numero + 1;
  });

  return ajouts;
}

// Redessine tout ce qui montre des tickets ou des dettes
function rafraichirVues() {
  afficherHistorique();
  if (vueActive === "tickets") afficherTickets();
  if (vueActive === "dettes") afficherDettes();
}

// --- Écrire tickets.json ---
// On relit d'abord le fichier existant et on récupère les tickets qu'il contient
// et que le navigateur n'a pas (navigateur vidé, autre PC...). Puis on réécrit
// le fichier complet. Comme ça, on ne perd jamais un ticket du fichier.
async function ecrireFichierTickets(demander = false) {
  try {
    if (!(await aLaPermission(demander))) {
      afficherEtatDossier();
      return;
    }
    const fichier = await dossierTickets.getFileHandle("tickets.json", { create: true });

    const texteExistant = await (await fichier.getFile()).text();
    if (texteExistant.trim() !== "") {
      let ancien;
      try {
        ancien = JSON.parse(texteExistant);
      } catch (erreur) {
        // Fichier abîmé : on ne l'écrase surtout pas, quelqu'un doit regarder
        afficherErreurDossier("tickets.json est illisible : il n'a pas été remplacé. " +
          "Renomme-le (ex. tickets-abime.json) pour en recréer un, puis vérifie-le.");
        return;
      }
      const ajouts = fusionnerDonnees(ancien);
      if (ajouts.tickets + ajouts.remboursements > 0) {
        sauvegarder();
        rafraichirVues();
        const info = "Récupéré depuis tickets.json : " + ajouts.tickets + " ticket(s), " +
                     ajouts.remboursements + " remboursement(s).";
        document.getElementById("info-historique").textContent = info;
        document.getElementById("info-tickets").textContent = info;
      }
    }

    const contenu = contenuFichierTickets();
    const ecriture = await fichier.createWritable();
    await ecriture.write(JSON.stringify(contenu, null, 2)); // null, 2 = joliment indenté
    await ecriture.close();
    afficherEtatDossier(true);
  } catch (erreur) {
    console.warn("Écriture de tickets.json impossible :", erreur);
    afficherEtatDossier();
  }
}

// Lit tickets.json sans l'écrire et récupère ce qui manque dans le navigateur
async function lireFichierAuDemarrage() {
  try {
    if (!(await aLaPermission(false))) return;
    const fichier = await dossierTickets.getFileHandle("tickets.json");
    const texte = await (await fichier.getFile()).text();
    if (texte.trim() === "") return;
    const ajouts = fusionnerDonnees(JSON.parse(texte));
    if (ajouts.tickets + ajouts.remboursements > 0) {
      sauvegarder();
      rafraichirVues();
      document.getElementById("info-historique").textContent =
        "Récupéré depuis tickets.json : " + ajouts.tickets + " ticket(s), " +
        ajouts.remboursements + " remboursement(s).";
    }
  } catch (erreur) {
    // Pas de fichier, ou fichier illisible : on verra à la prochaine écriture
  }
}

// --- Afficher l'état sous la commande ---
async function afficherEtatDossier(ecritureReussie = false) {
  zoneEtatDossier.innerHTML = "";

  if (dossierTickets && (ecritureReussie || (await aLaPermission(false)))) {
    // Tout va bien : on n'affiche rien sous la commande
    zoneEtatDossier.className = "";
    zoneEtatDossier.hidden = true;
    return;
  }

  zoneEtatDossier.hidden = false;
  zoneEtatDossier.className = "etat-alerte";
  const texte = document.createElement("span");
  const bouton = document.createElement("button");

  if (dossierTickets) {
    texte.textContent = "Dossier des tickets à reconnecter. ";
    bouton.textContent = "Reconnecter";
    bouton.addEventListener("click", () => ecrireFichierTickets(true));
  } else {
    texte.textContent = "Aucun dossier pour enregistrer les tickets. ";
    bouton.textContent = "Choisir le dossier";
    bouton.addEventListener("click", choisirDossier);
  }

  zoneEtatDossier.append(texte, bouton);
  ajouterBoutonTelecharger(zoneEtatDossier);
}

// --- Réglage dans le mode modification ---
function creerReglageDossier() {
  const bloc = document.createElement("div");
  bloc.className = "reglage-dossier";

  const texte = document.createElement("span");
  texte.textContent = dossierTickets
    ? "Dossier des tickets : « " + dossierTickets.name + " »"
    : "Dossier des tickets : aucun";

  const bouton = document.createElement("button");
  bouton.type = "button";
  bouton.textContent = dossierTickets ? "Changer de dossier" : "Choisir le dossier";
  bouton.addEventListener("click", choisirDossier);

  const message = document.createElement("p");
  message.className = "form-message";
  message.id = "message-dossier";

  bloc.append(texte, bouton);
  ajouterBoutonTelecharger(bloc);
  bloc.appendChild(message);
  return bloc;
}

// Au démarrage : on récupère le dossier choisi la dernière fois
relireDossier()
  .then(function (dossier) {
    dossierTickets = dossier;
    // On n'écrit PAS le fichier au démarrage : avec Live Server (VS Code),
    // chaque écriture recharge la page, qui réécrirait le fichier... à l'infini.
    // Le fichier est écrit seulement après une impression ou une reconnexion.
    afficherEtatDossier();
    // Par contre on peut le LIRE (ça ne recharge pas la page) pour récupérer
    // les tickets qui manqueraient, avant d'en imprimer un nouveau.
    lireFichierAuDemarrage();
  })
  .catch(() => afficherEtatDossier());

// ======================================================================
// ---------- Les dettes ----------
// ======================================================================
// "Mettre en dette" ouvre la liste des personnes. Un clic sur un nom
// imprime le ticket avec "DETTE : nom" et l'enregistre au nom de la personne.

const fenetreDette = document.getElementById("fenetre-dette");
const listePersonnes = document.getElementById("liste-personnes");
const champPersonne = document.getElementById("champ-personne");
const messagePersonne = document.getElementById("message-personne");

// Le total des dettes d'une personne (tous ses tickets "Dette")
function totalDette(nom) {
  let total = 0;
  historique.forEach(function (ticket) {
    if (ticket.dette === nom) total += ticket.total;
  });
  return Math.round(total * 100) / 100;
}

document.getElementById("btn-dette").addEventListener("click", function () {
  if (commande.length === 0) {
    messageCommande.textContent = "La commande est vide.";
    return;
  }
  champPersonne.value = "";
  messagePersonne.textContent = "";
  afficherPersonnes();
  fenetreDette.hidden = false;
});

function fermerFenetreDette() {
  fenetreDette.hidden = true;
}

document.getElementById("btn-annuler-dette").addEventListener("click", fermerFenetreDette);

// Affiche la liste des personnes, avec ce qu'elles doivent déjà
function afficherPersonnes() {
  listePersonnes.innerHTML = "";

  if (personnesDette.length === 0) {
    listePersonnes.appendChild(creerElement("li", "commande-vide", "Personne pour l'instant. Ajoute un nom ci-dessous."));
    return;
  }

  // Par ordre alphabétique pour s'y retrouver facilement
  [...personnesDette].sort((a, b) => a.localeCompare(b, "fr")).forEach(function (nom) {
    const li = document.createElement("li");
    const bouton = creerElement("button", "btn-personne");
    bouton.type = "button";
    bouton.appendChild(creerElement("span", "", nom));
    bouton.appendChild(creerElement("span", "dette-total", "doit " + formatPrix(resteDette(nom))));
    bouton.addEventListener("click", function () {
      fermerFenetreDette();
      finaliserCommande(nom); // imprime et enregistre au nom de la personne
    });
    li.appendChild(bouton);
    listePersonnes.appendChild(li);
  });
}

// Ajouter une personne à la liste
document.getElementById("form-personne").addEventListener("submit", function (evenement) {
  evenement.preventDefault();
  const nom = champPersonne.value.trim();

  if (nom === "") {
    messagePersonne.textContent = "Écris un nom.";
    return;
  }
  if (personnesDette.some(p => p.toLowerCase() === nom.toLowerCase())) {
    messagePersonne.textContent = "« " + nom + " » est déjà dans la liste.";
    return;
  }

  personnesDette.push(nom);
  sauvegarder();
  champPersonne.value = "";
  messagePersonne.textContent = "";
  afficherPersonnes();
});

// ======================================================================
// ---------- L'onglet Dettes ----------
// ======================================================================

const vueDettes = document.getElementById("vue-dettes");
const btnDettes = document.getElementById("btn-dettes");
const corpsDettes = document.getElementById("corps-dettes");
const piedDettes = document.getElementById("pied-dettes");

// Le total déjà remboursé par une personne (somme de son journal)
function totalRembourse(nom) {
  let total = 0;
  journalRemboursements.forEach(function (r) {
    if (r.nom === nom) total += r.montant;
  });
  return Math.round(total * 100) / 100;
}

// Ce qu'il reste à payer = dû - remboursé (jamais en dessous de 0)
function resteDette(nom) {
  const reste = totalDette(nom) - totalRembourse(nom);
  return Math.max(0, Math.round(reste * 100) / 100);
}

// L'historique d'une personne : ses tickets (+) et ses remboursements (−),
// du plus ancien au plus récent, avec ce qu'il restait après chaque mouvement
function mouvementsDette(nom) {
  const mouvements = [];

  historique.forEach(function (t) {
    if (t.dette === nom) {
      mouvements.push({
        type: "ticket",
        date: t.date,
        libelle: "Ticket n° " + t.numero + " (" + t.fete + ")",
        montant: t.total,
      });
    }
  });

  journalRemboursements.forEach(function (r) {
    if (r.nom === nom) {
      mouvements.push({
        type: "remboursement",
        date: r.date,
        libelle: r.note || "Remboursement",
        montant: -r.montant,
      });
    }
  });

  // Tri par date (les anciens remboursements sans date en premier)
  mouvements.sort((a, b) => (a.date || "").localeCompare(b.date || ""));

  let solde = 0;
  mouvements.forEach(function (m) {
    solde = Math.round((solde + m.montant) * 100) / 100;
    m.resteApres = solde;
  });
  return mouvements;
}

// Ajoute un remboursement au journal après vérification.
// Renvoie un message d'erreur, ou null si tout s'est bien passé.
// Vérifie un montant de remboursement : renvoie un message d'erreur, ou null si c'est bon.
function verifierRemboursement(nom, montantTexte) {
  const texte = String(montantTexte).trim().replace(",", ".");
  const montant = Number(texte);
  const reste = resteDette(nom);

  // Un nombre, avec au maximum 2 chiffres après la virgule (ex. 2 ou 2,5 ou 2,50)
  if (!/^\d+(\.\d{1,2})?$/.test(texte) || montant <= 0) {
    return "Écris un montant valide (ex. 2,50).";
  }
  if (montant > reste) {
    return "Trop élevé : " + nom + " ne doit plus que " + formatPrix(reste) + ".";
  }
  return null;
}

function ajouterRemboursement(nom, montantTexte) {
  const erreur = verifierRemboursement(nom, montantTexte);
  if (erreur) return erreur;
  const montant = Math.round(Number(String(montantTexte).trim().replace(",", ".")) * 100) / 100;

  // On retient l'événement en cours : l'argent est entré dans SA caisse
  journalRemboursements.push({ nom: nom, montant: montant, date: new Date().toISOString(), note: "", fete: nomFete });
  sauvegarder();
  ecrireFichierTickets();
  return null;
}

// Les personnes dont on a ouvert l'historique (clic sur le nom)
const personnesOuvertes = new Set();

// Date lisible : "07/12 17:42"
function formatDateCourte(dateTexte) {
  if (!dateTexte) return "—";
  return new Date(dateTexte).toLocaleString("fr-BE", {
    day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit",
  });
}

// Remplit le tableau des dettes
function afficherDettes() {
  corpsDettes.innerHTML = "";
  piedDettes.innerHTML = "";

  if (personnesDette.length === 0) {
    const tr = document.createElement("tr");
    const td = creerElement("td", "commande-vide", "Personne n'a encore de dette.");
    td.colSpan = 5;
    tr.appendChild(td);
    corpsDettes.appendChild(tr);
    return;
  }

  let totalDu = 0, totalRemb = 0, totalReste = 0;

  [...personnesDette].sort((a, b) => a.localeCompare(b, "fr")).forEach(function (nom) {
    const du = totalDette(nom);
    const rembourse = totalRembourse(nom);
    const reste = resteDette(nom);
    totalDu += du;
    totalRemb += rembourse;
    totalReste += reste;

    const tr = document.createElement("tr");

    // Le nom : un clic ouvre ou ferme l'historique
    const tdNom = document.createElement("td");
    const btnNom = creerElement("button", "btn-nom-dette",
      (personnesOuvertes.has(nom) ? "▾ " : "▸ ") + nom);
    btnNom.addEventListener("click", function () {
      if (personnesOuvertes.has(nom)) personnesOuvertes.delete(nom);
      else personnesOuvertes.add(nom);
      afficherDettes();
    });
    tdNom.appendChild(btnNom);
    tr.appendChild(tdNom);

    tr.appendChild(creerElement("td", "dette-montant", formatPrix(du)));
    tr.appendChild(creerElement("td", "dette-montant", formatPrix(rembourse)));

    // Le reste : en vert quand tout est payé
    const tdReste = creerElement("td", "dette-montant", reste === 0 ? "Payé ✓" : formatPrix(reste));
    tdReste.classList.add(reste === 0 ? "dette-payee" : "dette-a-payer");
    tr.appendChild(tdReste);

    // Nouveau remboursement : un champ + un bouton
    const tdAjout = document.createElement("td");
    const formulaire = creerElement("form", "form-remboursement");
    const champ = document.createElement("input");
    champ.type = "text";
    champ.inputMode = "decimal";
    champ.className = "champ-rembourse";
    champ.placeholder = "0,00";
    champ.disabled = reste === 0;
    const bouton = creerElement("button", "", "Ajouter");
    bouton.type = "submit";
    bouton.disabled = reste === 0;
    const message = creerElement("p", "form-message", "");
    formulaire.append(champ, bouton, message);
    formulaire.addEventListener("submit", function (evenement) {
      evenement.preventDefault();
      const valeur = champ.value;
      const erreur = verifierRemboursement(nom, valeur);
      if (erreur) {
        message.textContent = erreur;
        champ.focus();
        return;
      }
      // Montant correct : on demande le code avant de l'enregistrer
      demanderCode(function () {
        ajouterRemboursement(nom, valeur);
        afficherDettes();
      }, "Pour noter un remboursement de " + formatPrix(Math.round(Number(valeur.trim().replace(",", ".")) * 100) / 100) + " pour " + nom + ".");
    });
    tdAjout.appendChild(formulaire);
    tr.appendChild(tdAjout);

    corpsDettes.appendChild(tr);

    // L'historique de la personne, si on l'a ouvert
    if (personnesOuvertes.has(nom)) {
      const trDetail = creerElement("tr", "ligne-detail");
      const td = document.createElement("td");
      td.colSpan = 5;

      const liste = creerElement("ul", "historique-dette");
      const mouvements = mouvementsDette(nom);
      if (mouvements.length === 0) {
        liste.appendChild(creerElement("li", "commande-vide", "Aucun mouvement."));
      }
      mouvements.forEach(function (m) {
        const li = creerElement("li", m.type === "ticket" ? "mvt-ticket" : "mvt-remboursement");
        li.appendChild(creerElement("span", "mvt-date", formatDateCourte(m.date)));
        li.appendChild(creerElement("span", "mvt-libelle", m.libelle));
        li.appendChild(creerElement("span", "mvt-montant",
          (m.montant > 0 ? "+ " : "− ") + formatPrix(Math.abs(m.montant))));
        li.appendChild(creerElement("span", "mvt-reste", "reste " + formatPrix(Math.max(0, m.resteApres))));
        liste.appendChild(li);
      });

      td.appendChild(liste);
      trDetail.appendChild(td);
      corpsDettes.appendChild(trDetail);
    }
  });

  // La ligne des totaux
  const tr = document.createElement("tr");
  tr.appendChild(creerElement("td", "", "Total"));
  tr.appendChild(creerElement("td", "dette-montant", formatPrix(totalDu)));
  tr.appendChild(creerElement("td", "dette-montant", formatPrix(totalRemb)));
  tr.appendChild(creerElement("td", "dette-montant", formatPrix(totalReste)));
  tr.appendChild(creerElement("td", "", ""));
  piedDettes.appendChild(tr);
}

// ======================================================================
// ---------- L'onglet Tickets ----------
// ======================================================================
// Le détail de chaque ticket de la fête actuelle, du plus récent au plus ancien,
// avec un petit résumé en haut.

const zoneResumeTickets = document.getElementById("resume-tickets");
const zoneListeTickets = document.getElementById("liste-tickets");

// Une petite case du résumé : un chiffre et sa légende
function creerCaseResume(legende, valeur) {
  const caseResume = creerElement("div", "case-resume");
  caseResume.appendChild(creerElement("span", "case-resume-valeur", valeur));
  caseResume.appendChild(creerElement("span", "case-resume-legende", legende));
  return caseResume;
}

function afficherTickets() {
  document.getElementById("titre-tickets").textContent = "Tickets de « " + nomFete + " »";
  zoneResumeTickets.innerHTML = "";
  zoneListeTickets.innerHTML = "";

  // Seulement les tickets de la fête actuelle
  const tickets = historique.filter(t => t.fete === nomFete);

  // Le résumé : nombre de tickets, total, et total par mode de paiement
  let total = 0;
  const parPaiement = {}; // ex : { "Liquide": 12.5, "Bancontact": 8, "Dette": 5 }
  tickets.forEach(function (t) {
    total += t.total;
    const mode = t.paiement || "Non précisé";
    parPaiement[mode] = (parPaiement[mode] || 0) + t.total;
  });

  zoneResumeTickets.appendChild(creerCaseResume("tickets", String(tickets.length)));
  zoneResumeTickets.appendChild(creerCaseResume("total vendu", formatPrix(total)));
  Object.keys(parPaiement).forEach(function (mode) {
    zoneResumeTickets.appendChild(creerCaseResume(mode, formatPrix(parPaiement[mode])));
  });

  // La caisse : ce qu'il y avait au début et ce qu'il doit y avoir maintenant
  const caisse = bilanCaisse(nomFete);
  zoneResumeTickets.appendChild(creerCaseResume("fond de caisse (début)", formatPrix(caisse.fond)));
  if (caisse.remboursements) {
    zoneResumeTickets.appendChild(creerCaseResume("remboursements reçus", formatPrix(caisse.remboursements)));
  }
  const caseCaisse = creerCaseResume("liquide attendu en caisse", formatPrix(caisse.attendu));
  caseCaisse.classList.add("case-resume-caisse");
  zoneResumeTickets.appendChild(caseCaisse);

  if (tickets.length === 0) {
    zoneListeTickets.appendChild(creerElement("p", "commande-vide", "Aucun ticket pour cette fête."));
    return;
  }

  // Les tickets, du plus récent au plus ancien
  [...tickets].reverse().forEach(function (ticket) {
    const carte = creerElement("div", "carte-ticket");

    // En-tête : numéro, heure, paiement, total
    const entete = creerElement("div", "carte-ticket-entete");
    entete.appendChild(creerElement("span", "historique-numero", "N° " + ticket.numero));
    entete.appendChild(creerElement("span", "historique-heure", formatHeure(ticket.date)));

    const paiement = ticket.dette
      ? "Dette : " + ticket.dette
      : (ticket.paiement || "");
    if (paiement) {
      const badge = creerElement("span", "badge-paiement", paiement);
      if (ticket.dette) badge.classList.add("badge-dette");
      entete.appendChild(badge);
    }
    entete.appendChild(creerElement("span", "carte-ticket-total", formatPrix(ticket.total)));
    carte.appendChild(entete);

    // Les lignes du ticket
    const liste = creerElement("ul", "carte-ticket-lignes");
    ticket.lignes.forEach(function (ligne) {
      const li = creerElement("li", "");
      const texte = ligne.quantite + " × " + ligne.nom + (ligne.sauce ? " (" + ligne.sauce + ")" : "");
      li.appendChild(creerElement("span", "", texte));
      li.appendChild(creerElement("span", "ligne-prix", formatPrix(ligne.sousTotal)));
      liste.appendChild(li);
    });
    carte.appendChild(liste);

    // Supprimer, avec confirmation
    const pied = creerElement("div", "carte-ticket-pied");
    if (ticket === ticketASupprimerVue) {
      const question = ticket.dette
        ? "Dette de " + ticket.dette + " : supprimer ce ticket ? "
        : "Supprimer ce ticket ? ";
      const confirmation = creerElement("span", "historique-confirmation", question);
      const oui = creerElement("button", "btn-oui", "Oui");
      oui.addEventListener("click", () => demanderCode(() => supprimerTicket(ticket), "Pour supprimer le ticket n° " + ticket.numero + "."));
      const non = creerElement("button", "btn-non", "Non");
      non.addEventListener("click", function () {
        ticketASupprimerVue = null;
        afficherTickets();
      });
      confirmation.append(oui, non);
      pied.appendChild(confirmation);
    } else {
      const btn = creerElement("button", "btn-lien-supprimer", "Supprimer");
      btn.addEventListener("click", function () {
        ticketASupprimerVue = ticket;
        afficherTickets();
      });
      pied.appendChild(btn);
    }
    carte.appendChild(pied);

    zoneListeTickets.appendChild(carte);
  });
}

// ======================================================================
// ---------- Passer d'un onglet à l'autre ----------
// ======================================================================

const vues = {
  tickets: { section: document.getElementById("vue-tickets"), bouton: document.getElementById("btn-tickets"), texte: "Tickets", afficher: afficherTickets },
  dettes:  { section: vueDettes, bouton: btnDettes, texte: "Dettes", afficher: afficherDettes },
};

// Ouvre un onglet ("tickets" ou "dettes"). Recliquer dessus ramène à la caisse.
function ouvrirVue(nom) {
  if (modeEdition) changerMode(false); // on quitte le mode modification
  vueActive = vueActive === nom ? null : nom;

  Object.keys(vues).forEach(function (cle) {
    const vue = vues[cle];
    vue.section.hidden = cle !== vueActive;
    vue.bouton.classList.toggle("actif", cle === vueActive); // l'onglet ouvert est souligné
  });

  // La classe "vue-ouverte" cache la caisse (voir style.css)
  document.body.classList.toggle("vue-ouverte", vueActive !== null);
  btnModifier.hidden = vueActive !== null; // pas de mode modification depuis un onglet
  btnRetour.hidden = vueActive === null;   // "Retour à la caisse" tout à droite

  document.getElementById("info-tickets").textContent = "";
  if (vueActive) vues[vueActive].afficher();
}

const btnRetour = document.getElementById("btn-retour");
btnRetour.addEventListener("click", () => ouvrirVue(vueActive)); // reclique = retour à la caisse

vues.tickets.bouton.addEventListener("click", () => ouvrirVue("tickets"));
vues.dettes.bouton.addEventListener("click", () => ouvrirVue("dettes"));
