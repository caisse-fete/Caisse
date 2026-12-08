// ======================================================================
// outils.js : Petites fonctions utiles partout (format des prix et des dates,
// création d'éléments). Chargé juste après etat.js.
// ======================================================================

// Transforme un nombre en prix lisible : 2.5 -> "2,50 €"
function formatPrix(prix) {
  return prix.toFixed(2).replace(".", ",") + " €";
}

// Petite fonction pour créer un élément avec une classe et un texte
function creerElement(balise, classe, texte) {
  const element = document.createElement(balise);
  if (classe) element.className = classe;
  if (texte !== undefined) element.textContent = texte;
  return element;
}

// Transforme la date enregistrée en heure lisible : "17:42"
function formatHeure(dateTexte) {
  return new Date(dateTexte).toLocaleTimeString("fr-BE", { hour: "2-digit", minute: "2-digit" });
}

// Date lisible : "07/12 17:42"
function formatDateCourte(dateTexte) {
  if (!dateTexte) return "—";
  return new Date(dateTexte).toLocaleString("fr-BE", {
    day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit",
  });
}
