// ======================================================================
// demarrage.js : Ce qu'on fait au chargement de la page, une fois que TOUS les
// autres fichiers sont chargés (sinon une fonction pourrait ne pas encore exister).
// ======================================================================

afficherNomFete();

// On affiche les produits dès que la page est chargée
afficherProduits();

// Affichage de départ (commande vide)
afficherCommande();

choisirPaiement("Liquide");

afficherZonePaiement();

afficherHistorique();

// Au démarrage : on récupère le dossier choisi la dernière fois
relireDossier()
  .then(function (dossier) {
    dossierTickets = dossier;
    // On n'écrit PAS le fichier au démarrage : avec Live Server (VS Code),
    // chaque écriture recharge la page, qui réécrirait le fichier... à l'infini.
    // Le fichier est écrit seulement après une impression ou une reconnexion.
    afficherEtatDossier();
    // Par contre on peut le LIRE (ça ne recharge pas la page) pour récupérer
    // les tickets qui manqueraient, avant d'en imprimer un nouveau.
    lireFichierAuDemarrage();
  })
  .catch(() => afficherEtatDossier());
