// ======================================================================
// reglages.js : Les réglages du mode modification : l'événement, le fond de caisse,
// le choix du mode de paiement.
// ======================================================================

// ---------- Choisir ou créer un événement (mode modification) ----------

// ---------- Calcul de la caisse ----------
function fondCaisse(nomEvenement) {
  return fondsCaisse[nomEvenement] || 0;
}

// Ce que la caisse doit contenir en liquide pour un événement :
// fond de départ + ventes payées en liquide + remboursements de dettes reçus EN LIQUIDE pendant l'événement.
// (Bancontact et dettes n'entrent pas dans la caisse. Sans choix de paiement, on compte du liquide.)
function bilanCaisse(nomEvenement) {
  const fond = fondCaisse(nomEvenement);
  let liquide = 0;
  historique.forEach(function (t) {
    if (t.fete === nomEvenement && !t.dette && (t.paiement === "Liquide" || !t.paiement)) {
      liquide += t.total;
    }
  });
  let remboursements = 0;           // en liquide : dans la caisse
  let remboursementsBancontact = 0; // par Bancontact : pas dans la caisse
  journalRemboursements.forEach(function (r) {
    // Les corrections (montants négatifs) ne sortent pas d'argent de la caisse
    if (r.fete !== nomEvenement || r.montant <= 0) return;
    // Les anciens remboursements (sans mode de paiement) comptent comme du liquide
    if (r.paiement === "Bancontact") remboursementsBancontact += r.montant;
    else remboursements += r.montant;
  });
  const arrondi = x => Math.round(x * 100) / 100;
  return {
    fond: arrondi(fond),
    liquide: arrondi(liquide),
    remboursements: arrondi(remboursements),
    remboursementsBancontact: arrondi(remboursementsBancontact),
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
    (caisse.remboursements ? " et " + formatPrix(caisse.remboursements) + " de remboursements en liquide" : "") + ")";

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
