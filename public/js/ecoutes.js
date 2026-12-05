// Compter les ecoutes des enregistrements, dans Google Analytics.
//
// POURQUOI PAS LE COMPTEUR DU SERVEUR. Le site tourne sur Render, dont
// le disque est remis a neuf a chaque deploiement et a chaque reveil :
// un compteur garde en memoire repart donc de zero sans prevenir. Google
// Analytics, lui, est deja installe et conserve l'historique.
//
// POURQUOI UN NOM D'EVENEMENT PAR LANGUE plutot qu'un seul evenement
// avec un parametre : dans Google Analytics, un parametre n'apparait
// dans les rapports qu'apres avoir ete declare comme dimension
// personnalisee. Des noms distincts se lisent immediatement, sans
// aucun reglage, dans Rapports > Engagement > Evenements.
//
// POURQUOI TROIS PALIERS. Un demarrage ne dit pas grand-chose : on
// clique, on ecoute dix secondes, on s'en va. La moitie et la fin
// disent si le conte est vraiment ecoute. C'est la seule mesure qui
// reponde a la question posee.
//
// POURQUOI DEUX EVENEMENTS A CHAQUE PALIER, un general et un detaille.
// Le general (ecoute_fr_fin) donne le total des quatre contes d'un
// coup d'oeil, et prolonge la serie commencee le 29 novembre. Le
// detaille (titre_sorciere_fr_fin) dit LEQUEL a ete ecoute.
//
// Le conte etait d'abord absent du nom, au motif que chaque conte a sa
// propre page et que << Pages et ecrans >> les separe deja. C'est vrai,
// mais ce rapport compte des VUES DE PAGE, pas des ecoutes : il ne dit
// pas combien de visiteurs ont vraiment appuye sur lecture, ni dans
// quelle langue. D'ou le nom detaille, ajoute le 5 decembre 2026.
//
// POURQUOI DEUX PREFIXES DIFFERENTS, ecoute_ et titre_. C'est ce qui
// rend les rapports lisibles. Les deux familles comptent les MEMES
// ecoutes : un filtre qui attrape les deux additionne chaque ecoute
// deux fois, et la ligne Total ne veut plus rien dire. Avec deux
// prefixes, un seul filtre << contient >> isole la famille voulue.
//
// ET LE TOTAL N'A DE SENS QUE SUR UN SEUL PALIER, puisqu'une ecoute
// complete declenche les quatre. Le filtre a donner dans Analytics
// combine donc les deux : << contient titre_ >> ET << contient _fin >>
// pour les ecoutes terminees conte par conte.

(function () {
  "use strict";

  var LANGUES = {
    "conte": "fr",            // l'histoire entiere en francais
    "conte-lu": "lu",         // la meme en luxembourgeois
    "mots": "mots"            // les mots de la frontiere, bilingues
  };

  function envoyer(nom, details) {
    if (typeof window.gtag === "function") window.gtag("event", nom, details);
  }

  function suivre(lecteur) {
    var m = /^\/ecoute\/([^/]+)\/([^/?#]+)/.exec(
      lecteur.getAttribute("src") || "");
    if (!m) return;
    var langue = LANGUES[m[1]];
    if (!langue) return;
    var conte = m[2];
    var faits = Object.create(null);

    function une_fois(palier) {
      if (faits[palier]) return;
      faits[palier] = true;
      var details = {
        conte: conte,
        langue: langue,
        page: location.pathname
      };
      envoyer("ecoute_" + langue + "_" + palier, details);
      envoyer("titre_" + conte + "_" + langue + "_" + palier, details);
    }

    lecteur.addEventListener("play", function () { une_fois("debut"); });

    lecteur.addEventListener("timeupdate", function () {
      // On ne se fie pas a duration tant qu'elle n'est pas connue : sur
      // un fichier en cours de chargement elle vaut NaN ou Infinity.
      var d = lecteur.duration;
      if (!isFinite(d) || d <= 0) return;
      var part = lecteur.currentTime / d;
      if (part >= 0.25) une_fois("quart");
      if (part >= 0.5) une_fois("moitie");
      if (part >= 0.9) une_fois("fin");
    });

    // Un conte peut se terminer sans que timeupdate ait atteint 0,9 :
    // sur un fichier court, ou si l'auditeur saute a la fin.
    lecteur.addEventListener("ended", function () { une_fois("fin"); });
  }

  function demarrer() {
    var lecteurs = document.querySelectorAll('audio[src^="/ecoute/"]');
    for (var i = 0; i < lecteurs.length; i++) suivre(lecteurs[i]);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", demarrer);
  } else {
    demarrer();
  }
})();
