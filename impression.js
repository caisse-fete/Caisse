// ======================================================================
// impression.js : Le ticket : le remplir, régler la taille du papier, l'imprimer.
// ======================================================================

// ======================================================================
// ---------- l'impression du ticket ----------
// ======================================================================

const zoneTicket = document.getElementById("ticket");

// (le numéro de commande "numeroCommande" est déclaré en haut du fichier,
//  avec la sauvegarde, car sauvegarder() en a besoin dès le début)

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

  // Le commentaire, seulement s'il y en a un
  const commentaire = lireCommentaire();
  if (commentaire) {
    zoneTicket.appendChild(creerElement("div", "ticket-commentaire", commentaire));
  }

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
