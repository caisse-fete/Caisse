// ======================================================================
// historique.js : Les 5 derniers tickets sous la commande, et la suppression d'un ticket.
// ======================================================================

// ======================================================================
// ---------- Les 5 derniers tickets (sous la commande) ----------
// ======================================================================

const listeHistorique = document.getElementById("liste-historique");

// Le ticket pour lequel on demande "Supprimer ?" (null = aucun)
let ticketASupprimer = null;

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
