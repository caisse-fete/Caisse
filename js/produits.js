// ======================================================================
// produits.js : L'affichage des produits, et leur modification (ajouter, modifier, déplacer,
// supprimer), les catégories et les sauces.
// ======================================================================

// ---------- afficher la liste des produits ----------

// Affiche tous les produits du menu, rangés par catégorie
function afficherProduits() {
  zoneProduits.innerHTML = ""; // on vide la zone avant de tout redessiner

  // Chaque changement du menu se termine par un nouvel affichage :
  // c'est donc le bon moment pour sauvegarder
  sauvegarder();

  // En mode modification, le champ "Nom de la fête" tout en haut
  if (modeEdition) {
    zoneProduits.appendChild(creerFormulaireNomFete());
    zoneProduits.appendChild(creerReglagePaiement());
    zoneProduits.appendChild(creerReglageDossier());
    zoneProduits.appendChild(creerBlocImportExport());
  }

  categories.forEach(function (categorie) {
    const produitsDeLaCategorie = menu.filter(produit => produit.categorie === categorie);

    // En mode caisse, on n'affiche pas les catégories vides
    if (produitsDeLaCategorie.length === 0 && !modeEdition) {
      return; // dans un forEach, return passe à la catégorie suivante
    }

    // Le titre de la catégorie
    // (ou le formulaire pour la renommer si on a cliqué dessus en mode modification)
    if (modeEdition && categorie === categorieEnRenommage) {
      zoneProduits.appendChild(creerFormulaireRenommage(categorie));
    } else {
      const titre = document.createElement("h3");
      titre.textContent = categorie;

      if (modeEdition) {
        titre.className = "titre-modifiable";
        titre.title = "Renommer " + categorie;
        titre.addEventListener("click", function () {
          categorieEnRenommage = categorie;
          categorieASupprimer = null;
          afficherProduits();
        });
        // En mode modification : le titre + l'option sauce + supprimer
        zoneProduits.appendChild(creerEnteteCategorie(categorie, titre, produitsDeLaCategorie));
      } else {
        zoneProduits.appendChild(titre);
      }
    }

    // Un conteneur pour les boutons de cette catégorie
    const grille = document.createElement("div");
    grille.className = "grille-produits";

    // Un bouton (ou une case en mode modification) par produit.
    // Le produit en cours de modification est remplacé par le formulaire.
    produitsDeLaCategorie.forEach(function (produit) {
      if (modeEdition && produit === produitEnModif) {
        grille.appendChild(creerFormulaireProduit(categorie, produit));
      } else {
        grille.appendChild(creerCaseProduit(produit));
      }
    });

    // En mode modification : une case en plus à la fin pour ajouter un produit
    if (modeEdition) {
      if (categorieEnAjout === categorie) {
        grille.appendChild(creerFormulaireProduit(categorie));
      } else {
        grille.appendChild(creerCaseAjout(categorie));
      }
    }

    zoneProduits.appendChild(grille);
  });

  // En mode modification, on ajoute le formulaire de nouvelle catégorie
  // et la gestion de la liste des sauces
  if (modeEdition) {
    zoneProduits.appendChild(creerFormulaireCategorie());
    zoneProduits.appendChild(creerGestionSauces());
  }
}

// ---------- En-tête d'une catégorie (mode modification) ----------

// La catégorie pour laquelle on demande "Supprimer ?" (null = aucune)
let categorieASupprimer = null;

// Le produit propose-t-il une sauce ? (coché sur le produit, ou sur toute sa catégorie)
function aDesSauces(produit) {
  return produit.sauce === true || categoriesSauce.includes(produit.categorie);
}

// Le titre, la case « Sauce pour toute la catégorie » et le bouton Supprimer
function creerEnteteCategorie(categorie, titre, produitsDeLaCategorie) {
  const entete = document.createElement("div");
  entete.className = "entete-categorie";

  // L'option sauce de la catégorie
  const labelSauce = document.createElement("label");
  labelSauce.className = "option-sauce option-sauce-categorie";
  const caseSauce = document.createElement("input");
  caseSauce.type = "checkbox";
  caseSauce.checked = categoriesSauce.includes(categorie);
  caseSauce.addEventListener("change", function () {
    if (caseSauce.checked) {
      if (!categoriesSauce.includes(categorie)) categoriesSauce.push(categorie);
    } else {
      categoriesSauce = categoriesSauce.filter(c => c !== categorie);
    }
    afficherProduits(); // redessine (et sauvegarde)
  });
  labelSauce.append(caseSauce, " Sauce pour toute la catégorie");

  const btnSupprimer = document.createElement("button");
  btnSupprimer.type = "button";
  btnSupprimer.className = "btn-lien-supprimer";
  btnSupprimer.textContent = "Supprimer la catégorie";
  btnSupprimer.addEventListener("click", function () {
    categorieASupprimer = categorie;
    afficherProduits();
  });

  entete.append(titre, labelSauce, btnSupprimer);

  // La confirmation, sous le titre
  if (categorie === categorieASupprimer) {
    const nombre = produitsDeLaCategorie.length;
    const confirmation = document.createElement("div");
    confirmation.className = "confirmation-categorie" + (nombre > 0 ? " avec-produits" : "");

    const texte = document.createElement("p");
    if (nombre === 0) {
      texte.textContent = "Supprimer la catégorie « " + categorie + " » ?";
    } else {
      const noms = produitsDeLaCategorie.slice(0, 5).map(p => p.nom).join(", ") + (nombre > 5 ? "…" : "");
      texte.textContent = "⚠ « " + categorie + " » contient encore " + nombre + " produit" + (nombre > 1 ? "s" : "") +
        " (" + noms + "). Ils seront supprimés aussi. " +
        "Pour les garder, déplace-les d'abord : clique sur un produit et change sa catégorie.";
    }

    const oui = document.createElement("button");
    oui.type = "button";
    oui.className = "btn-oui";
    oui.textContent = nombre === 0 ? "Oui, supprimer" : "Supprimer avec les " + nombre + " produit" + (nombre > 1 ? "s" : "");
    oui.addEventListener("click", () => supprimerCategorie(categorie));

    const non = document.createElement("button");
    non.type = "button";
    non.className = "btn-non";
    non.textContent = "Annuler";
    non.addEventListener("click", function () {
      categorieASupprimer = null;
      afficherProduits();
    });

    confirmation.append(texte, oui, non);
    const bloc = document.createElement("div");
    bloc.append(entete, confirmation);
    return bloc;
  }

  return entete;
}

// Supprime une catégorie et les produits qu'elle contient encore
function supprimerCategorie(categorie) {
  categories = categories.filter(c => c !== categorie);
  categoriesSauce = categoriesSauce.filter(c => c !== categorie);
  menu = menu.filter(p => p.categorie !== categorie);

  // La commande en cours ne doit pas garder un produit qui n'existe plus
  commande = commande.filter(ligne => menu.includes(ligne.produit));
  afficherCommande();

  categorieASupprimer = null;
  if (categorieEnAjout === categorie) categorieEnAjout = null;
  produitEnModif = null;
  afficherProduits(); // redessine (et sauvegarde)
}

// ---------- Une case produit ----------

// En mode caisse : un bouton qu'on clique pour commander.
// En mode modification : une case avec une croix pour supprimer.
function creerCaseProduit(produit) {
  // Un bouton ne peut pas contenir un autre bouton (la croix),
  // donc en mode modification la case est une simple div.
  const caseProduit = document.createElement(modeEdition ? "div" : "button");
  caseProduit.className = "produit";

  const nom = document.createElement("span");
  nom.className = "produit-nom";
  nom.textContent = produit.nom;

  const prix = document.createElement("span");
  prix.className = "produit-prix";
  prix.textContent = formatPrix(produit.prix);

  caseProduit.appendChild(nom);
  caseProduit.appendChild(prix);

  // En mode modification, une petite étiquette montre l'option sauce
  if (modeEdition && aDesSauces(produit)) {
    const etiquette = document.createElement("span");
    etiquette.className = "etiquette-sauce";
    etiquette.textContent = "Sauce";
    caseProduit.appendChild(etiquette);
  }

  if (modeEdition) {
    // Un clic sur la case ouvre le formulaire de modification
    caseProduit.title = "Modifier " + produit.nom;
    caseProduit.addEventListener("click", function () {
      produitEnModif = produit;
      categorieEnAjout = null; // un seul formulaire ouvert à la fois
      afficherProduits();
    });

    // La croix de suppression, en haut à droite de la case
    const croix = document.createElement("button");
    croix.className = "btn-supprimer";
    croix.textContent = "×";
    croix.title = "Supprimer " + produit.nom;
    croix.addEventListener("click", function (evenement) {
      // La croix est dans la case : sans ça, le clic ouvrirait aussi la modification
      evenement.stopPropagation();
      supprimerProduit(produit);
    });
    caseProduit.appendChild(croix);

    // Les flèches ← → pour déplacer le produit dans sa catégorie
    const fleches = document.createElement("div");
    fleches.className = "fleches";

    const gauche = document.createElement("button");
    gauche.className = "btn-fleche";
    gauche.textContent = "←";
    gauche.title = "Déplacer vers la gauche";

    const droite = document.createElement("button");
    droite.className = "btn-fleche";
    droite.textContent = "→";
    droite.title = "Déplacer vers la droite";

    gauche.addEventListener("click", function (evenement) {
      evenement.stopPropagation(); // ne pas ouvrir la modification
      deplacerProduit(produit, -1);
    });
    droite.addEventListener("click", function (evenement) {
      evenement.stopPropagation();
      deplacerProduit(produit, +1);
    });

    // On grise la flèche inutile pour le premier et le dernier produit
    const memeCategorie = menu.filter(p => p.categorie === produit.categorie);
    gauche.disabled = memeCategorie[0] === produit;
    droite.disabled = memeCategorie[memeCategorie.length - 1] === produit;

    fleches.append(gauche, droite);
    caseProduit.appendChild(fleches);
  } else {
    // Mode caisse avec option sauce : une liste déroulante sous le bouton.
    // Un select ne peut pas aller DANS un bouton, donc on emballe les deux dans une div.
    let choixSauce = null;
    if (aDesSauces(produit)) {
      choixSauce = document.createElement("select");
      choixSauce.className = "choix-sauce";

      const sansSauce = document.createElement("option");
      sansSauce.value = "";
      sansSauce.textContent = "Sans sauce";
      choixSauce.appendChild(sansSauce);

      sauces.forEach(function (s) {
        const option = document.createElement("option");
        option.value = s;
        option.textContent = s;
        choixSauce.appendChild(option);
      });
    }

    // Un clic ajoute le produit à la commande
    // (1 unité, ou le nombre tapé dans la case Quantité, avec la sauce choisie)
    caseProduit.addEventListener("click", function () {
      const sauce = choixSauce ? choixSauce.value : "";
      ajouterALaCommande(produit, lireQuantite(), sauce);
      if (choixSauce) choixSauce.value = ""; // on revient à "Sans sauce"
    });

    if (choixSauce) {
      const conteneur = document.createElement("div");
      conteneur.className = "produit-avec-sauce";
      conteneur.append(caseProduit, choixSauce);
      return conteneur;
    }
  }

  return caseProduit;
}

// ---------- Déplacer un produit (flèches) ----------

// Échange le produit avec son voisin de la même catégorie.
// sens = -1 : vers la gauche, sens = +1 : vers la droite
function deplacerProduit(produit, sens) {
  // Les produits de la catégorie, dans l'ordre d'affichage
  const memeCategorie = menu.filter(p => p.categorie === produit.categorie);
  const position = memeCategorie.indexOf(produit);
  const voisin = memeCategorie[position + sens];

  if (!voisin) return; // déjà tout au début ou tout à la fin

  // On échange leurs places dans le tableau "menu"
  const i = menu.indexOf(produit);
  const j = menu.indexOf(voisin);
  menu[i] = voisin;
  menu[j] = produit;

  afficherProduits();
}

// Retire un produit du menu puis redessine
function supprimerProduit(produit) {
  const position = menu.indexOf(produit);
  if (position !== -1) {
    menu.splice(position, 1); // splice(position, 1) enlève 1 élément à cette position
  }
  afficherProduits();
}

// ---------- Ajouter ou modifier un produit (mode modification) ----------

// La case "+" à la fin d'une catégorie
function creerCaseAjout(categorie) {
  const caseAjout = document.createElement("button");
  caseAjout.className = "produit case-ajout";
  caseAjout.textContent = "+";
  caseAjout.title = "Ajouter un produit dans " + categorie;
  caseAjout.addEventListener("click", function () {
    categorieEnAjout = categorie; // on ouvre le formulaire dans cette catégorie
    produitEnModif = null;        // un seul formulaire ouvert à la fois
    afficherProduits();
  });
  return caseAjout;
}

// Le petit formulaire, utilisé pour les deux cas :
//   - produit absent : il remplace la case "+" pour AJOUTER un produit
//   - produit donné  : il remplace la case du produit pour le MODIFIER
function creerFormulaireProduit(categorie, produit = null) {
  const formulaire = document.createElement("form");
  formulaire.className = "produit form-produit";

  const champNom = document.createElement("input");
  champNom.type = "text";
  champNom.placeholder = "Nom";
  if (produit) champNom.value = produit.nom; // pré-rempli en modification

  const champPrix = document.createElement("input");
  champPrix.type = "text";
  champPrix.inputMode = "decimal"; // clavier chiffres sur téléphone
  champPrix.placeholder = "Prix (ex : 2,50)";
  if (produit) champPrix.value = produit.prix.toFixed(2).replace(".", ",");

  // En modification seulement : une liste pour changer la catégorie du produit
  const choixCategorie = document.createElement("select");
  categories.forEach(function (c) {
    const option = document.createElement("option");
    option.value = c;
    option.textContent = c;
    choixCategorie.appendChild(option);
  });
  choixCategorie.value = categorie;

  // La case à cocher "Avec sauce"
  const labelSauce = document.createElement("label");
  labelSauce.className = "option-sauce";
  const caseSauce = document.createElement("input");
  caseSauce.type = "checkbox";
  caseSauce.checked = produit ? produit.sauce : false;
  const texteSauce = document.createElement("span");
  labelSauce.append(caseSauce, texteSauce); // cliquer sur le texte coche aussi

  // Si la catégorie a l'option sauce, la case est cochée d'office (et bloquée)
  function majCaseSauce() {
    const categorieChoisie = produit ? choixCategorie.value : categorie;
    const parCategorie = categoriesSauce.includes(categorieChoisie);
    caseSauce.disabled = parCategorie;
    caseSauce.checked = parCategorie || (produit ? produit.sauce : false);
    texteSauce.textContent = parCategorie ? " Avec sauce (toute la catégorie)" : " Avec sauce";
  }
  majCaseSauce();
  choixCategorie.addEventListener("change", majCaseSauce);

  const message = document.createElement("p");
  message.className = "form-message";

  const btnAjouter = document.createElement("button");
  btnAjouter.type = "submit";
  btnAjouter.textContent = produit ? "Enregistrer" : "Ajouter";

  const btnAnnuler = document.createElement("button");
  btnAnnuler.type = "button"; // type "button" : ne déclenche pas le submit
  btnAnnuler.textContent = "Annuler";
  btnAnnuler.addEventListener("click", function () {
    categorieEnAjout = null;
    produitEnModif = null;
    afficherProduits();
  });

  formulaire.append(champNom, champPrix);
  if (produit) formulaire.append(choixCategorie);
  formulaire.append(labelSauce, message, btnAjouter, btnAnnuler);

  formulaire.addEventListener("submit", function (evenement) {
    evenement.preventDefault();

    // Case bloquée par la catégorie : on garde le réglage propre au produit
    const avecSauce = caseSauce.disabled ? (produit ? produit.sauce : false) : caseSauce.checked;
    const erreur = produit
      ? modifierProduit(produit, champNom.value, champPrix.value, choixCategorie.value, avecSauce)
      : ajouterProduit(champNom.value, champPrix.value, categorie, avecSauce);

    if (erreur) {
      message.textContent = erreur;
    } else {
      categorieEnAjout = null;
      produitEnModif = null;
      afficherProduits();
    }
  });

  // On place le curseur dans le champ Nom dès que le formulaire est affiché
  setTimeout(() => champNom.focus(), 0);

  return formulaire;
}

// Vérifie le nom et le prix saisis.
// Renvoie { erreur } si quelque chose ne va pas, sinon { nom, prix } nettoyés.
// "produitIgnore" : en modification, le produit lui-même ne compte pas comme doublon.
function verifierProduit(nom, prixTexte, categorie, produitIgnore = null) {
  nom = nom.trim();
  // On accepte la virgule comme séparateur : "2,50" devient "2.50"
  const prix = parseFloat(prixTexte.replace(",", "."));

  if (nom === "") {
    return { erreur: "Écris un nom." };
  }
  if (isNaN(prix) || prix < 0) {
    return { erreur: "Écris un prix valide." };
  }

  const existeDeja = menu.some(p =>
    p !== produitIgnore &&
    p.categorie === categorie &&
    p.nom.toLowerCase() === nom.toLowerCase()
  );
  if (existeDeja) {
    return { erreur: "« " + nom + " » existe déjà ici." };
  }

  return { nom: nom, prix: prix };
}

// Ajoute un produit au menu.
// Renvoie un message d'erreur, ou null si tout s'est bien passé.
function ajouterProduit(nom, prixTexte, categorie, avecSauce) {
  const resultat = verifierProduit(nom, prixTexte, categorie);
  if (resultat.erreur) return resultat.erreur;

  menu.push({ nom: resultat.nom, prix: resultat.prix, categorie: categorie, sauce: avecSauce });
  return null;
}

// Change le nom, le prix, la catégorie et l'option sauce d'un produit existant.
// Renvoie un message d'erreur, ou null si tout s'est bien passé.
function modifierProduit(produit, nom, prixTexte, nouvelleCategorie, avecSauce) {
  const resultat = verifierProduit(nom, prixTexte, nouvelleCategorie, produit);
  if (resultat.erreur) return resultat.erreur;

  produit.nom = resultat.nom;
  produit.prix = resultat.prix;
  produit.sauce = avecSauce;

  // S'il change de catégorie, on le met à la fin de sa nouvelle catégorie
  if (nouvelleCategorie !== produit.categorie) {
    produit.categorie = nouvelleCategorie;
    menu.splice(menu.indexOf(produit), 1);
    menu.push(produit);
  }
  return null;
}

// ---------- Ajouter une catégorie (mode modification) ----------

// Crée le petit formulaire : un champ texte + un bouton
function creerFormulaireCategorie() {
  const formulaire = document.createElement("form");
  formulaire.className = "form-categorie";

  const champ = document.createElement("input");
  champ.type = "text";
  champ.placeholder = "Nouvelle catégorie (ex : Desserts)";

  const bouton = document.createElement("button");
  bouton.type = "submit";
  bouton.textContent = "Ajouter la catégorie";

  const message = document.createElement("p");
  message.className = "form-message";

  formulaire.appendChild(champ);
  formulaire.appendChild(bouton);
  formulaire.appendChild(message);

  // "submit" se déclenche au clic sur le bouton OU avec la touche Entrée
  formulaire.addEventListener("submit", function (evenement) {
    evenement.preventDefault(); // empêche la page de se recharger

    const erreur = ajouterCategorie(champ.value);
    if (erreur) {
      message.textContent = erreur;
      champ.focus();
    } else {
      afficherProduits(); // redessine avec la nouvelle catégorie
    }
  });

  return formulaire;
}

// Ajoute une catégorie au tableau.
// Renvoie un message d'erreur, ou null si tout s'est bien passé.
function ajouterCategorie(nom) {
  nom = nom.trim(); // enlève les espaces au début et à la fin

  if (nom === "") {
    return "Écris un nom de catégorie.";
  }

  // On compare sans tenir compte des majuscules : "boisson" = "Boisson"
  const existeDeja = categories.some(c => c.toLowerCase() === nom.toLowerCase());
  if (existeDeja) {
    return "La catégorie « " + nom + " » existe déjà.";
  }

  categories.push(nom);
  return null;
}

// ---------- La liste des sauces (mode modification) ----------

// Un bloc avec chaque sauce (et sa croix) + un champ pour en ajouter une
function creerGestionSauces() {
  const bloc = document.createElement("div");
  bloc.className = "gestion-sauces";

  const titre = document.createElement("h3");
  titre.textContent = "Sauces";
  bloc.appendChild(titre);

  // Les sauces existantes, en petites pastilles
  const liste = document.createElement("div");
  liste.className = "liste-sauces";

  if (sauces.length === 0) {
    liste.textContent = "Aucune sauce pour l'instant.";
  }

  sauces.forEach(function (sauce) {
    const pastille = document.createElement("span");
    pastille.className = "pastille-sauce";
    pastille.textContent = sauce;

    const croix = document.createElement("button");
    croix.className = "btn-supprimer-sauce";
    croix.textContent = "×";
    croix.title = "Supprimer " + sauce;
    croix.addEventListener("click", function () {
      sauces = sauces.filter(s => s !== sauce);
      afficherProduits();
    });

    pastille.appendChild(croix);
    liste.appendChild(pastille);
  });
  bloc.appendChild(liste);

  // Le formulaire pour ajouter une sauce
  const formulaire = document.createElement("form");
  formulaire.className = "form-categorie"; // même style que l'ajout de catégorie

  const champ = document.createElement("input");
  champ.type = "text";
  champ.placeholder = "Nouvelle sauce (ex : Américaine)";

  const bouton = document.createElement("button");
  bouton.type = "submit";
  bouton.textContent = "Ajouter la sauce";

  const message = document.createElement("p");
  message.className = "form-message";

  formulaire.append(champ, bouton, message);

  formulaire.addEventListener("submit", function (evenement) {
    evenement.preventDefault();
    const erreur = ajouterSauce(champ.value);
    if (erreur) {
      message.textContent = erreur;
    } else {
      afficherProduits();
    }
  });

  bloc.appendChild(formulaire);
  return bloc;
}

// Ajoute une sauce à la liste.
// Renvoie un message d'erreur, ou null si tout s'est bien passé.
function ajouterSauce(nom) {
  nom = nom.trim();
  if (nom === "") {
    return "Écris un nom de sauce.";
  }
  if (sauces.some(s => s.toLowerCase() === nom.toLowerCase())) {
    return "La sauce « " + nom + " » existe déjà.";
  }
  sauces.push(nom);
  return null;
}

// ---------- Renommer une catégorie (mode modification) ----------

// Le formulaire qui remplace le titre : champ + Enregistrer / Annuler
function creerFormulaireRenommage(categorie) {
  const formulaire = document.createElement("form");
  formulaire.className = "form-renommage";

  const champ = document.createElement("input");
  champ.type = "text";
  champ.value = categorie;

  const btnEnregistrer = document.createElement("button");
  btnEnregistrer.type = "submit";
  btnEnregistrer.textContent = "Enregistrer";

  const btnAnnuler = document.createElement("button");
  btnAnnuler.type = "button";
  btnAnnuler.textContent = "Annuler";
  btnAnnuler.addEventListener("click", function () {
    categorieEnRenommage = null;
    afficherProduits();
  });

  const message = document.createElement("p");
  message.className = "form-message";

  formulaire.append(champ, btnEnregistrer, btnAnnuler, message);

  formulaire.addEventListener("submit", function (evenement) {
    evenement.preventDefault();
    const erreur = renommerCategorie(categorie, champ.value);
    if (erreur) {
      message.textContent = erreur;
    } else {
      categorieEnRenommage = null;
      afficherProduits();
    }
  });

  // Curseur dans le champ, texte sélectionné pour pouvoir retaper directement
  setTimeout(() => champ.select(), 0);

  return formulaire;
}

// Change le nom d'une catégorie, partout où il est utilisé.
// Renvoie un message d'erreur, ou null si tout s'est bien passé.
function renommerCategorie(ancienNom, nouveauNom) {
  nouveauNom = nouveauNom.trim();

  if (nouveauNom === "") {
    return "Écris un nom de catégorie.";
  }
  if (nouveauNom === ancienNom) {
    return null; // rien à changer
  }

  // Doublon avec une AUTRE catégorie ? ("Boisson" -> "boisson" reste permis)
  const existeDeja = categories.some(c =>
    c !== ancienNom && c.toLowerCase() === nouveauNom.toLowerCase()
  );
  if (existeDeja) {
    return "La catégorie « " + nouveauNom + " » existe déjà.";
  }

  // 1. Dans la liste des catégories (on garde la même position)
  categories[categories.indexOf(ancienNom)] = nouveauNom;

  // 2. Dans chaque produit de cette catégorie
  menu.forEach(function (produit) {
    if (produit.categorie === ancienNom) {
      produit.categorie = nouveauNom;
    }
  });

  // 3. Dans la liste des catégories avec sauce
  if (categoriesSauce.includes(ancienNom)) {
    categoriesSauce[categoriesSauce.indexOf(ancienNom)] = nouveauNom;
  }

  // 4. Si le formulaire "ajouter un produit" était ouvert dans cette catégorie
  if (categorieEnAjout === ancienNom) {
    categorieEnAjout = nouveauNom;
  }

  return null;
}
