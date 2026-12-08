// ======================================================================
// commande.js : La commande en cours, le total et le mode de paiement.
// ======================================================================

// ======================================================================
// ---------- la commande et le total ----------
// ======================================================================

const champQuantite = document.getElementById("quantite");
const listeCommande = document.getElementById("lignes-commande");
const affichageTotal = document.getElementById("total");
const messageCommande = document.getElementById("message-commande");
const champCommentaire = document.getElementById("commentaire");

// Le commentaire tapé, nettoyé ("" s'il est vide ou fait seulement d'espaces)
function lireCommentaire() {
  return champCommentaire.value.trim();
}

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
  champCommentaire.value = ""; // chaque commande repart sans commentaire
  messageCommande.textContent = "";
  choisirPaiement("Liquide"); // chaque nouvelle commande repart sur Liquide
  afficherCommande();
}

document.getElementById("btn-nouvelle").addEventListener("click", nouvelleCommande);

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
