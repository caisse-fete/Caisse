// ======================================================================
// dossier-tickets.js : Le dossier choisi sur le PC et le fichier tickets.json.
// ======================================================================

// ======================================================================
// ---------- Enregistrement des tickets dans un dossier (tickets.json) ----------
// ======================================================================
// Une page web ne peut pas écrire n'importe où sur le PC.
// Avec Chrome ou Edge, on peut choisir UNE FOIS un dossier :
// la page a ensuite le droit d'y écrire le fichier tickets.json.

// Le dossier choisi (null tant qu'aucun dossier n'est choisi)
let dossierTickets = null;

const zoneEtatDossier = document.getElementById("etat-dossier");

// Transforme la commande en cours en "fiche" et l'ajoute à l'historique
function enregistrerTicket() {
  historique.push({
    fete: nomFete, // le nom de la fête À CE MOMENT-LÀ (ne change plus ensuite)
    numero: numeroCommande,
    date: new Date().toISOString(), // ex : "2026-12-07T16:30:00.000Z"
    paiement: detteEnCours ? "Dette" : (paiementActive ? modePaiement : null),
    dette: detteEnCours, // le nom de la personne, ou null
    lignes: commande.map(ligne => ({
      nom: ligne.produit.nom,
      categorie: ligne.produit.categorie,
      sauce: ligne.sauce,
      quantite: ligne.quantite,
      prixUnitaire: ligne.produit.prix,
      sousTotal: ligne.produit.prix * ligne.quantite,
    })),
    total: calculerTotal(),
    commentaire: lireCommentaire(), // "" s'il n'y en a pas
  });
}

// --- Mémoriser le dossier choisi ---
// Un dossier ne peut pas aller dans localStorage (ce n'est pas du texte),
// on utilise donc IndexedDB, l'autre mémoire du navigateur.
function ouvrirBase() {
  return new Promise(function (resoudre, rejeter) {
    const requete = indexedDB.open("caisse-fete", 1);
    requete.onupgradeneeded = () => requete.result.createObjectStore("reglages");
    requete.onsuccess = () => resoudre(requete.result);
    requete.onerror = () => rejeter(requete.error);
  });
}

async function memoriserDossier(dossier) {
  const base = await ouvrirBase();
  base.transaction("reglages", "readwrite").objectStore("reglages").put(dossier, "dossier");
}

async function relireDossier() {
  const base = await ouvrirBase();
  return new Promise(function (resoudre) {
    const requete = base.transaction("reglages").objectStore("reglages").get("dossier");
    requete.onsuccess = () => resoudre(requete.result || null);
    requete.onerror = () => resoudre(null);
  });
}

// --- Choisir le dossier ---
async function choisirDossier() {
  if (!window.showDirectoryPicker) {
    afficherErreurDossier(
      "Ce navigateur ne permet pas de choisir un dossier. " +
      "Ouvre index.html avec Google Chrome ou Microsoft Edge, " +
      "ou utilise le bouton « Télécharger tickets.json »."
    );
    return;
  }

  let dossierChoisi;
  try {
    // Ouvre la fenêtre Windows pour choisir un dossier
    dossierChoisi = await window.showDirectoryPicker({ id: "tickets", mode: "readwrite" });
  } catch (erreur) {
    // AbortError = on a fermé la fenêtre sans choisir : ce n'est pas une erreur
    if (erreur.name !== "AbortError") {
      afficherErreurDossier("Impossible d'ouvrir le dossier (" + erreur.name + " : " + erreur.message + ")");
      console.error(erreur);
    }
    return;
  }

  dossierTickets = dossierChoisi;
  try {
    await memoriserDossier(dossierTickets);
  } catch (erreur) {
    console.warn("Le dossier ne sera pas retenu au prochain démarrage :", erreur);
  }
  await ecrireFichierTickets();
  if (modeEdition) afficherProduits(); // met à jour le réglage affiché
}

// Affiche un message d'erreur sous la commande ET dans le mode modification
function afficherErreurDossier(texte) {
  zoneEtatDossier.hidden = false;
  zoneEtatDossier.className = "etat-alerte";
  zoneEtatDossier.textContent = texte;
  ajouterBoutonTelecharger(zoneEtatDossier);

  const messageReglage = document.getElementById("message-dossier");
  if (messageReglage) messageReglage.textContent = texte;
}

// --- Solution de secours : télécharger tickets.json ---
// Le fichier arrive dans le dossier Téléchargements, comme n'importe quel téléchargement.
function telechargerTickets() {
  const contenu = contenuFichierTickets();
  const blob = new Blob([JSON.stringify(contenu, null, 2)], { type: "application/json" });
  const lien = document.createElement("a");
  lien.href = URL.createObjectURL(blob);
  lien.download = "tickets.json";
  lien.click();
  URL.revokeObjectURL(lien.href);
}

function ajouterBoutonTelecharger(parent) {
  const bouton = document.createElement("button");
  bouton.type = "button";
  bouton.className = "btn-telecharger";
  bouton.textContent = "Télécharger tickets.json";
  bouton.addEventListener("click", telechargerTickets);
  parent.appendChild(bouton);
}

// --- Vérifier qu'on a le droit d'écrire ---
// Après un redémarrage, le navigateur redemande l'autorisation (au clic).
async function aLaPermission(demander) {
  if (!dossierTickets) return false;
  const options = { mode: "readwrite" };
  if ((await dossierTickets.queryPermission(options)) === "granted") return true;
  if (demander) return (await dossierTickets.requestPermission(options)) === "granted";
  return false;
}

// --- Le contenu de tickets.json : les tickets regroupés par fête ---
// Résultat :
// {
//   "misAJour": "...",
//   "fetes": [
//     {
//       "nom": "Souper du patro", "nombreTickets": 12, "total": 85.5,
//       "articles": [ { "nom": "Frites", "quantite": 20, "total": 50 }, ... ],
//       "tickets": [...]
//     },
//     ...
//   ]
// }
function contenuFichierTickets() {
  const fetes = [];

  historique.forEach(function (ticket) {
    // La fête de ce ticket existe-t-elle déjà dans la liste ?
    let fete = fetes.find(f => f.nom === ticket.fete);
    if (!fete) {
      fete = { nom: ticket.fete, nombreTickets: 0, total: 0, articles: [], dettes: [], tickets: [] };
      fetes.push(fete);
    }
    fete.tickets.push(ticket);
    fete.nombreTickets++;
    // Arrondi au centime (les nombres à virgule de JavaScript font parfois 8.000000001)
    fete.total = Math.round((fete.total + ticket.total) * 100) / 100;

    // On additionne chaque produit vendu (sans tenir compte de la sauce)
    ticket.lignes.forEach(function (ligne) {
      let article = fete.articles.find(a => a.nom === ligne.nom);
      if (!article) {
        article = { nom: ligne.nom, quantite: 0, total: 0 };
        fete.articles.push(article);
      }
      article.quantite += ligne.quantite;
      article.total = Math.round((article.total + ligne.sousTotal) * 100) / 100;
    });

    // Les dettes : le total dû par chaque personne
    if (ticket.dette) {
      let dette = fete.dettes.find(d => d.nom === ticket.dette);
      if (!dette) {
        dette = { nom: ticket.dette, total: 0 };
        fete.dettes.push(dette);
      }
      dette.total = Math.round((dette.total + ticket.total) * 100) / 100;
    }
  });

  // Les articles les plus vendus en premier
  fetes.forEach(fete => fete.articles.sort((a, b) => b.quantite - a.quantite));

  // La caisse de chaque fête : fond de départ et argent liquide attendu à la fin
  fetes.forEach(function (fete) {
    const caisse = bilanCaisse(fete.nom);
    fete.caisse = {
      fond: caisse.fond,
      ventesLiquide: caisse.liquide,
      remboursementsLiquide: caisse.remboursements,
      remboursementsBancontact: caisse.remboursementsBancontact,
      attenduFin: caisse.attendu,
    };
  });

  // Le bilan des dettes de chaque personne, toutes fêtes confondues
  const bilanDettes = personnesDette.map(nom => ({
    nom: nom,
    du: totalDette(nom),
    rembourse: totalRembourse(nom),
    reste: resteDette(nom),
    historique: mouvementsDette(nom), // chaque ticket et chaque remboursement, dans l'ordre
  }));

  return {
    misAJour: new Date().toISOString(),
    bilanDettes: bilanDettes,
    fetes: fetes,
    // Ce qu'il faut en plus pour tout pouvoir récupérer depuis ce fichier
    donnees: {
      personnesDette: personnesDette,
      evenements: evenements,
      journalRemboursements: journalRemboursements,
      ticketsSupprimes: ticketsSupprimes,
      fondsCaisse: fondsCaisse,
    },
  };
}

// --- Écrire tickets.json ---
// On relit d'abord le fichier existant et on récupère les tickets qu'il contient
// et que le navigateur n'a pas (navigateur vidé, autre PC...). Puis on réécrit
// le fichier complet. Comme ça, on ne perd jamais un ticket du fichier.
async function ecrireFichierTickets(demander = false) {
  try {
    if (!(await aLaPermission(demander))) {
      afficherEtatDossier();
      return;
    }
    const fichier = await dossierTickets.getFileHandle("tickets.json", { create: true });

    const texteExistant = await (await fichier.getFile()).text();
    if (texteExistant.trim() !== "") {
      let ancien;
      try {
        ancien = JSON.parse(texteExistant);
      } catch (erreur) {
        // Fichier abîmé : on ne l'écrase surtout pas, quelqu'un doit regarder
        afficherErreurDossier("tickets.json est illisible : il n'a pas été remplacé. " +
          "Renomme-le (ex. tickets-abime.json) pour en recréer un, puis vérifie-le.");
        return;
      }
      const ajouts = fusionnerDonnees(ancien);
      if (ajouts.tickets + ajouts.remboursements > 0) {
        sauvegarder();
        rafraichirVues();
        const info = "Récupéré depuis tickets.json : " + ajouts.tickets + " ticket(s), " +
                     ajouts.remboursements + " remboursement(s).";
        document.getElementById("info-historique").textContent = info;
        document.getElementById("info-tickets").textContent = info;
      }
    }

    const contenu = contenuFichierTickets();
    const ecriture = await fichier.createWritable();
    await ecriture.write(JSON.stringify(contenu, null, 2)); // null, 2 = joliment indenté
    await ecriture.close();
    afficherEtatDossier(true);
  } catch (erreur) {
    console.warn("Écriture de tickets.json impossible :", erreur);
    afficherEtatDossier();
  }
}

// Lit tickets.json sans l'écrire et récupère ce qui manque dans le navigateur
async function lireFichierAuDemarrage() {
  try {
    if (!(await aLaPermission(false))) return;
    const fichier = await dossierTickets.getFileHandle("tickets.json");
    const texte = await (await fichier.getFile()).text();
    if (texte.trim() === "") return;
    const ajouts = fusionnerDonnees(JSON.parse(texte));
    if (ajouts.tickets + ajouts.remboursements > 0) {
      sauvegarder();
      rafraichirVues();
      document.getElementById("info-historique").textContent =
        "Récupéré depuis tickets.json : " + ajouts.tickets + " ticket(s), " +
        ajouts.remboursements + " remboursement(s).";
    }
  } catch (erreur) {
    // Pas de fichier, ou fichier illisible : on verra à la prochaine écriture
  }
}

// --- Afficher l'état sous la commande ---
async function afficherEtatDossier(ecritureReussie = false) {
  zoneEtatDossier.innerHTML = "";

  if (dossierTickets && (ecritureReussie || (await aLaPermission(false)))) {
    // Tout va bien : on n'affiche rien sous la commande
    zoneEtatDossier.className = "";
    zoneEtatDossier.hidden = true;
    return;
  }

  zoneEtatDossier.hidden = false;
  zoneEtatDossier.className = "etat-alerte";
  const texte = document.createElement("span");
  const bouton = document.createElement("button");

  if (dossierTickets) {
    texte.textContent = "Dossier des tickets à reconnecter. ";
    bouton.textContent = "Reconnecter";
    bouton.addEventListener("click", () => ecrireFichierTickets(true));
  } else {
    texte.textContent = "Aucun dossier pour enregistrer les tickets. ";
    bouton.textContent = "Choisir le dossier";
    bouton.addEventListener("click", choisirDossier);
  }

  zoneEtatDossier.append(texte, bouton);
  ajouterBoutonTelecharger(zoneEtatDossier);
}

// --- Réglage dans le mode modification ---
function creerReglageDossier() {
  const bloc = document.createElement("div");
  bloc.className = "reglage-dossier";

  const texte = document.createElement("span");
  texte.textContent = dossierTickets
    ? "Dossier des tickets : « " + dossierTickets.name + " »"
    : "Dossier des tickets : aucun";

  const bouton = document.createElement("button");
  bouton.type = "button";
  bouton.textContent = dossierTickets ? "Changer de dossier" : "Choisir le dossier";
  bouton.addEventListener("click", choisirDossier);

  const message = document.createElement("p");
  message.className = "form-message";
  message.id = "message-dossier";

  bloc.append(texte, bouton);
  ajouterBoutonTelecharger(bloc);
  bloc.appendChild(message);
  return bloc;
}
