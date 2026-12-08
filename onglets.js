// ======================================================================
// onglets.js : Passer d'un onglet à l'autre (Tickets, Dettes, retour à la caisse).
// ======================================================================

// ======================================================================
// ---------- Passer d'un onglet à l'autre ----------
// ======================================================================

const vues = {
  tickets: { section: document.getElementById("vue-tickets"), bouton: document.getElementById("btn-tickets"), texte: "Tickets", afficher: afficherTickets },
  dettes:  { section: vueDettes, bouton: btnDettes, texte: "Dettes", afficher: afficherDettes },
};

// Ouvre un onglet ("tickets" ou "dettes"). Recliquer dessus ramène à la caisse.
function ouvrirVue(nom) {
  if (modeEdition) changerMode(false); // on quitte le mode modification
  vueActive = vueActive === nom ? null : nom;

  Object.keys(vues).forEach(function (cle) {
    const vue = vues[cle];
    vue.section.hidden = cle !== vueActive;
    vue.bouton.classList.toggle("actif", cle === vueActive); // l'onglet ouvert est souligné
  });

  // La classe "vue-ouverte" cache la caisse (voir css/onglets.css)
  document.body.classList.toggle("vue-ouverte", vueActive !== null);
  btnModifier.hidden = vueActive !== null; // pas de mode modification depuis un onglet
  btnRetour.hidden = vueActive === null;   // "Retour à la caisse" tout à droite

  document.getElementById("info-tickets").textContent = "";
  if (vueActive) vues[vueActive].afficher();
}

const btnRetour = document.getElementById("btn-retour");
btnRetour.addEventListener("click", () => ouvrirVue(vueActive)); // reclique = retour à la caisse

vues.tickets.bouton.addEventListener("click", () => ouvrirVue("tickets"));
vues.dettes.bouton.addEventListener("click", () => ouvrirVue("dettes"));
