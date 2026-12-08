// ======================================================================
// fusion.js : Fusion : récupérer les tickets et dettes d'un tickets.json ou d'une sauvegarde
// sans rien perdre ni créer de doublon.
// ======================================================================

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
    if (typeof r.paiement === "string") copie.paiement = r.paiement;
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
