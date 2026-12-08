// ======================================================================
// etat.js : Les données de l'appli (menu, tickets, dettes...) et leur sauvegarde dans le navigateur.
// Ce fichier est chargé en premier : tous les autres utilisent ces variables.
// ======================================================================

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

// Les catégories dont TOUS les produits proposent une sauce (ex : ["Snacks"]).
// Plus besoin de cocher « Avec sauce » sur chaque produit.
let categoriesSauce = [...(MENU_PAR_DEFAUT.categoriesSauce || [])];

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
// ---------- la sauvegarde ----------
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
    categoriesSauce: categoriesSauce,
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
categoriesSauce = donneesChargees.categoriesSauce ?? categoriesSauce;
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
