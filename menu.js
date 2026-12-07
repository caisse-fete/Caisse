// ======================================================================
// Le menu de départ de la caisse
// ======================================================================
// Ce fichier contient les catégories, les sauces et les produits
// utilisés la toute première fois que la caisse est ouverte.
//
// Ensuite, l'appli garde ses propres modifications dans le navigateur.
// Pour charger un autre menu tout fait, utilise plutôt le bouton
// « Importer un menu » en mode modification (fichier .json).
//
// Pour chaque produit :
//   nom       : le nom affiché sur le bouton et le ticket
//   prix      : en euros, avec un point (2.5 = 2,50 €)
//   categorie : doit être une des catégories ci-dessous
//   sauce     : true si on peut choisir une sauce avec, sinon false

const MENU_PAR_DEFAUT = {
  categories: ["Boisson", "Nourriture"],

  sauces: ["Ketchup", "Mayonnaise", "Andalouse", "Samouraï"],

  produits: [
    { nom: "Bière", prix: 2.5, categorie: "Boisson", sauce: false },
    { nom: "Soda", prix: 1.5, categorie: "Boisson", sauce: false },
    { nom: "Eau", prix: 1, categorie: "Boisson", sauce: false },
    { nom: "Hot-dog", prix: 3, categorie: "Nourriture", sauce: true },
    { nom: "Frites", prix: 2.5, categorie: "Nourriture", sauce: true },
  ],
};
