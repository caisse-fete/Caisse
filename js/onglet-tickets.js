// ======================================================================
// onglet-tickets.js : L'onglet Tickets : le résumé et la liste des tickets de l'événement.
// ======================================================================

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
    zoneResumeTickets.appendChild(creerCaseResume("remboursements en liquide", formatPrix(caisse.remboursements)));
  }
  if (caisse.remboursementsBancontact) {
    zoneResumeTickets.appendChild(creerCaseResume("remboursements Bancontact", formatPrix(caisse.remboursementsBancontact)));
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

    // Le commentaire, seulement s'il y en a un
    if (ticket.commentaire) {
      carte.appendChild(creerElement("p", "carte-ticket-commentaire", "💬 " + ticket.commentaire));
    }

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
