// ======================================================================
// code-acces.js : Le bouton « Modifier les produits » et le clavier du code d'accès.
// ======================================================================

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
  categorieASupprimer = null;

  // On redessine les produits (le formulaire apparaît ou disparaît)
  afficherProduits();
}

// ---------- Le code d'accès au mode modification ----------
// Attention : ce code est lisible par quelqu'un qui ouvre js/code-acces.js.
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
