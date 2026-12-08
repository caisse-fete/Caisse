// ======================================================================
// dettes.js : Les dettes : la fenêtre « Mettre en dette » et l'onglet Dettes.
// ======================================================================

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
        libelle: (r.note || "Remboursement") + (r.paiement ? " (" + r.paiement + ")" : ""),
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

// paiement : "Liquide" (l'argent va dans la caisse) ou "Bancontact"
function ajouterRemboursement(nom, montantTexte, paiement = "Liquide") {
  const erreur = verifierRemboursement(nom, montantTexte);
  if (erreur) return erreur;
  const montant = Math.round(Number(String(montantTexte).trim().replace(",", ".")) * 100) / 100;

  // On retient l'événement en cours : l'argent est entré dans SA caisse
  journalRemboursements.push({ nom: nom, montant: montant, date: new Date().toISOString(), note: "", fete: nomFete, paiement: paiement });
  sauvegarder();
  ecrireFichierTickets();
  return null;
}

// Les personnes dont on a ouvert l'historique (clic sur le nom)
const personnesOuvertes = new Set();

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
    // Liquide ou Bancontact (le liquide est compté dans la caisse attendue)
    const choixPaiement = document.createElement("select");
    choixPaiement.className = "choix-paiement-rembourse";
    choixPaiement.disabled = reste === 0;
    ["Liquide", "Bancontact"].forEach(function (mode) {
      const option = document.createElement("option");
      option.value = mode;
      option.textContent = mode;
      choixPaiement.appendChild(option);
    });
    const bouton = creerElement("button", "", "Ajouter");
    bouton.type = "submit";
    bouton.disabled = reste === 0;
    const message = creerElement("p", "form-message", "");
    formulaire.append(champ, choixPaiement, bouton, message);
    formulaire.addEventListener("submit", function (evenement) {
      evenement.preventDefault();
      const valeur = champ.value;
      const paiement = choixPaiement.value;
      const erreur = verifierRemboursement(nom, valeur);
      if (erreur) {
        message.textContent = erreur;
        champ.focus();
        return;
      }
      // Montant correct : on demande le code avant de l'enregistrer
      demanderCode(function () {
        ajouterRemboursement(nom, valeur, paiement);
        afficherDettes();
      }, "Pour noter un remboursement de " + formatPrix(Math.round(Number(valeur.trim().replace(",", ".")) * 100) / 100) +
         " en " + paiement + " pour " + nom + ".");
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
