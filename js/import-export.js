// ======================================================================
// import-export.js : Importer / exporter le menu, sauvegarde complète et restauration.
// ======================================================================

// ---------- Importer / exporter le menu (mode modification) ----------
// Format du fichier .json (le même que menu-exemple.json) :
// {
//   "categories": ["Boissons", "Snacks"],
//   "categoriesSauce": ["Snacks"],      (facultatif : tous ces produits ont une sauce)
//   "sauces": ["Ketchup", "Mayonnaise"],
//   "produits": [ { "nom": "Frites", "prix": 2.5, "categorie": "Snacks", "sauce": true }, ... ]
// }

// Le menu d'avant le dernier import, pour pouvoir annuler (null = rien à annuler)
let menuAvantImport = null;
let messageImport = ""; // message affiché sous les boutons

function creerBlocImportExport() {
  const bloc = document.createElement("div");
  bloc.className = "reglage-dossier bloc-import";

  // Un vrai champ "fichier", caché : le joli bouton clique dessus à sa place
  const champFichier = document.createElement("input");
  champFichier.type = "file";
  champFichier.accept = ".json,application/json";
  champFichier.hidden = true;
  champFichier.addEventListener("change", function () {
    if (champFichier.files.length > 0) importerMenu(champFichier.files[0]);
  });

  const btnImporter = document.createElement("button");
  btnImporter.type = "button";
  btnImporter.textContent = "Importer un menu (.json)";
  btnImporter.addEventListener("click", () => champFichier.click());

  const btnExporter = document.createElement("button");
  btnExporter.type = "button";
  btnExporter.className = "btn-telecharger";
  btnExporter.textContent = "Exporter le menu";
  btnExporter.addEventListener("click", exporterMenu);

  // Sauvegarde complète : tout (menu, réglages, tickets, dettes) dans un seul fichier
  const champRestaurer = document.createElement("input");
  champRestaurer.type = "file";
  champRestaurer.accept = ".json,application/json";
  champRestaurer.hidden = true;
  champRestaurer.addEventListener("change", function () {
    if (champRestaurer.files.length > 0) restaurerSauvegarde(champRestaurer.files[0]);
  });

  const btnSauvegarde = document.createElement("button");
  btnSauvegarde.type = "button";
  btnSauvegarde.textContent = "Sauvegarde complète";
  btnSauvegarde.addEventListener("click", telechargerSauvegarde);

  const btnRestaurer = document.createElement("button");
  btnRestaurer.type = "button";
  btnRestaurer.className = "btn-telecharger";
  btnRestaurer.textContent = "Restaurer une sauvegarde";
  btnRestaurer.addEventListener("click", () => champRestaurer.click());

  bloc.append(champFichier, btnImporter, btnExporter, champRestaurer, btnSauvegarde, btnRestaurer);

  if (menuAvantImport) {
    const btnAnnuler = document.createElement("button");
    btnAnnuler.type = "button";
    btnAnnuler.className = "btn-telecharger";
    btnAnnuler.textContent = "Annuler l'import";
    btnAnnuler.addEventListener("click", annulerImport);
    bloc.appendChild(btnAnnuler);
  }

  const message = document.createElement("p");
  message.className = "form-message";
  message.textContent = messageImport;
  bloc.appendChild(message);

  return bloc;
}

// Lit le fichier choisi, vérifie son contenu et remplace le menu
function importerMenu(fichier) {
  const lecteur = new FileReader();

  lecteur.onload = function () {
    let donnees;
    try {
      donnees = JSON.parse(lecteur.result);
    } catch (erreur) {
      messageImport = "Ce fichier n'est pas un JSON valide.";
      afficherProduits();
      return;
    }

    const erreur = verifierMenuImporte(donnees);
    if (erreur) {
      messageImport = erreur;
      afficherProduits();
      return;
    }

    // On garde une copie de l'ancien menu pour "Annuler l'import"
    menuAvantImport = { menu: menu, categories: categories, sauces: sauces, categoriesSauce: categoriesSauce };

    // Les produits, nettoyés
    menu = donnees.produits.map(p => ({
      nom: String(p.nom).trim(),
      prix: Number(p.prix),
      categorie: String(p.categorie).trim(),
      sauce: p.sauce === true,
    }));

    // Les catégories : celles du fichier, plus celles utilisées par un produit et oubliées
    categories = Array.isArray(donnees.categories) ? donnees.categories.map(String) : [];
    menu.forEach(function (p) {
      if (!categories.includes(p.categorie)) categories.push(p.categorie);
    });

    // Les sauces : celles du fichier, sinon on garde les actuelles
    if (Array.isArray(donnees.sauces)) sauces = donnees.sauces.map(String);

    // Les catégories avec sauce (seulement celles qui existent)
    categoriesSauce = Array.isArray(donnees.categoriesSauce)
      ? donnees.categoriesSauce.map(String).filter(c => categories.includes(c))
      : [];

    messageImport = "Menu importé : " + menu.length + " produits dans " + categories.length + " catégories.";
    nouvelleCommande(); // l'ancienne commande parle d'anciens produits
    afficherProduits(); // redessine (et sauvegarde)
  };

  lecteur.readAsText(fichier);
}

// Renvoie un message d'erreur si le fichier ne ressemble pas à un menu, sinon null
function verifierMenuImporte(donnees) {
  if (!donnees || !Array.isArray(donnees.produits)) {
    return "Le fichier doit contenir une liste « produits ».";
  }
  for (const p of donnees.produits) {
    if (!p || typeof p.nom !== "string" || p.nom.trim() === "") {
      return "Un produit n'a pas de nom.";
    }
    if (typeof p.prix !== "number" || isNaN(p.prix) || p.prix < 0) {
      return "Le prix de « " + p.nom + " » n'est pas valide (exemple : 2.5).";
    }
    if (typeof p.categorie !== "string" || p.categorie.trim() === "") {
      return "« " + p.nom + " » n'a pas de catégorie.";
    }
  }
  return null;
}

function annulerImport() {
  menu = menuAvantImport.menu;
  categories = menuAvantImport.categories;
  sauces = menuAvantImport.sauces;
  categoriesSauce = menuAvantImport.categoriesSauce || [];
  menuAvantImport = null;
  messageImport = "Import annulé, l'ancien menu est revenu.";
  nouvelleCommande();
  afficherProduits();
}

// ---------- Sauvegarde complète et restauration ----------
// Télécharge TOUT dans un fichier : à faire avant de vider le navigateur,
// de changer de PC, ou simplement de temps en temps.
function telechargerSauvegarde() {
  const contenu = { type: "sauvegarde-caisse", date: new Date().toISOString(), ...donneesASauvegarder() };
  const jour = new Date().toISOString().slice(0, 10);
  const blob = new Blob([JSON.stringify(contenu, null, 2)], { type: "application/json" });
  const lien = document.createElement("a");
  lien.href = URL.createObjectURL(blob);
  lien.download = "sauvegarde-caisse-" + jour + ".json";
  lien.click();
  URL.revokeObjectURL(lien.href);
  messageImport = "Sauvegarde téléchargée (dossier Téléchargements).";
  afficherProduits();
}

// Restaure une sauvegarde complète (ou récupère les tickets d'un tickets.json).
// Le menu et les réglages sont remplacés (on peut annuler) ;
// les tickets, dettes et remboursements sont AJOUTÉS : rien n'est perdu.
function restaurerSauvegarde(fichier) {
  const lecteur = new FileReader();
  lecteur.onload = function () {
    messageImport = restaurerTexte(lecteur.result);
    afficherProduits();
  };
  lecteur.readAsText(fichier);
}

// Renvoie le message à afficher
function restaurerTexte(texte) {
  let source;
  try {
    source = JSON.parse(texte);
  } catch (erreur) {
    return "Ce fichier n'est pas un JSON valide.";
  }
  if (!source || typeof source !== "object") return "Ce fichier n'est pas une sauvegarde.";

  const estSauvegarde = Array.isArray(source.menu);
  const estTickets = Array.isArray(source.fetes) || Array.isArray(source.tickets);
  if (!estSauvegarde && !estTickets) {
    return "Ce fichier n'est ni une sauvegarde complète, ni un tickets.json.";
  }

  let morceaux = [];
  if (estSauvegarde) {
    const erreur = verifierMenuImporte({ produits: source.menu });
    if (erreur) return "Sauvegarde abîmée : " + erreur;
    menuAvantImport = { menu: menu, categories: categories, sauces: sauces, categoriesSauce: categoriesSauce };
    menu = source.menu.map(p => ({ ...p }));
    categories = Array.isArray(source.categories) ? source.categories.map(String) : [];
    menu.forEach(p => { if (!categories.includes(p.categorie)) categories.push(p.categorie); });
    if (Array.isArray(source.sauces)) sauces = source.sauces.map(String);
    categoriesSauce = Array.isArray(source.categoriesSauce)
      ? source.categoriesSauce.map(String).filter(c => categories.includes(c))
      : [];
    if (typeof source.paiementActive === "boolean") paiementActive = source.paiementActive;
    if (typeof source.nomFete === "string" && source.nomFete) {
      nomFete = source.nomFete;
      if (!evenements.includes(nomFete)) evenements.push(nomFete);
      afficherNomFete();
    }
    morceaux.push("menu de " + menu.length + " produits");
  }

  const ajouts = fusionnerDonnees(source);
  morceaux.push(ajouts.tickets + " ticket(s) et " + ajouts.remboursements + " remboursement(s) ajoutés");

  nouvelleCommande();
  sauvegarder();
  ecrireFichierTickets();
  rafraichirVues();
  return (estSauvegarde ? "Sauvegarde restaurée : " : "Tickets récupérés : ") + morceaux.join(", ") + ".";
}

// Télécharge le menu actuel en menu.json (pour le garder ou le modifier)
function exporterMenu() {
  const contenu = { categories: categories, categoriesSauce: categoriesSauce, sauces: sauces, produits: menu };
  const blob = new Blob([JSON.stringify(contenu, null, 2)], { type: "application/json" });
  const lien = document.createElement("a");
  lien.href = URL.createObjectURL(blob);
  lien.download = "menu.json";
  lien.click();
  URL.revokeObjectURL(lien.href);
}
