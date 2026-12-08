// -------------------
// 🧠 Fonctions utilitaires
// -------------------
function getPanier() {
  return JSON.parse(localStorage.getItem("panier") || "[]");
}

function savePanier(panier) {
  localStorage.setItem("panier", JSON.stringify(panier));
}

function updatePanierCompteur() {
  const compteur = document.getElementById("panier-compteur");
  if (!compteur) return;

  const panier = getPanier();
  const totalArticles = panier.reduce((sum, item) => sum + item.quantity, 0);

  compteur.textContent = totalArticles > 0 ? `(${totalArticles})` : "";
  compteur.style.display = "inline";
}

// -------------------
// ➕ Ajout depuis page accueil / boutique
// -------------------
function initialiserBoutonsAjouter() {
  // .btn-panier : classe historique. .btn-cart : celle des boutons
  // de commande des fiches de livres. Les deux doivent repondre.
  const boutons = document.querySelectorAll(".btn-panier, .btn-cart");
  if (!boutons.length) return;

  boutons.forEach(bouton => {
    bouton.addEventListener("click", (e) => {
      e.preventDefault();

      const id = bouton.dataset.id;
      const name = bouton.dataset.nom;
      const price = parseInt(bouton.dataset.prix, 10);

      const panier = getPanier();
      const existant = panier.find(item => item.id === id);

      if (existant) {
        existant.quantity += 1;
      } else {
        panier.push({ id, name, price, quantity: 1 });
      }

      savePanier(panier);
      updatePanierCompteur();
      setTimeout(() => {
        window.location.href = "/boutique/panier-en.html";
      }, 1000);
    });
  });
}

// -------------------
// 🛒 Affichage panier
// -------------------
function afficherPanier() {
  const tbody = document.getElementById("liste-panier");
  const totalElt = document.getElementById("total-produits");
  const boutonPayer = document.getElementById("payer");

  if (!tbody || !totalElt || !boutonPayer) return;

  const panier = getPanier();
  let totalGeneral = 0;

  if (panier.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5">Your cart is empty</td></tr>`;
    boutonPayer.style.display = "none";
    return;
  }

  panier.forEach((item, index) => {
    const ligne = document.createElement("tr");
    const total = item.price * item.quantity;
    totalGeneral += total;

    ligne.innerHTML = `
  <td data-label="Product">${item.name}</td>
  <td data-label="Unit price">${(item.price / 100).toFixed(2)} €</td>
  <td data-label="Quantity"><input type="number" min="1" value="${item.quantity}" onchange="changerQuantite(${index}, this.value)" /></td>
  <td data-label="Total">${(total / 100).toFixed(2)} €</td>
  <td data-label="Actions"><button class="btn-supprimer" onclick="supprimerArticle(${index})">❌</button></td>
`;
    tbody.appendChild(ligne);
  });

  totalElt.textContent = (totalGeneral / 100).toFixed(2);
}

// -------------------
// 🧾 Frais de port & total
// -------------------
function mettreAJourFraisEtTotal() {
  const panier = getPanier();
  const pays = document.getElementById("pays")?.value;
  if (!pays) return;

  const totalProduitsSpan = document.getElementById("total-produits");
  const fraisPortSpan = document.getElementById("frais-port");
  const totalGeneralSpan = document.getElementById("total-general");
  const paysLabel = document.getElementById("pays-label");

  let totalProduits = 0;
  let totalQuantite = 0;

  panier.forEach(item => {
    totalProduits += item.price * item.quantity;
    totalQuantite += item.quantity;
  });

  const frais = calculerFraisDePort(pays, poidsDuPanier(panier));
  const total = totalProduits + frais;


  if (totalProduitsSpan) totalProduitsSpan.textContent = (totalProduits / 100).toFixed(2);
  if (fraisPortSpan)     fraisPortSpan.textContent = (frais / 100).toFixed(2);
  if (totalGeneralSpan)  totalGeneralSpan.textContent = (total / 100).toFixed(2);
  if (paysLabel)         paysLabel.textContent = pays;
  totalProduitsSpan.textContent = (totalProduits / 100).toFixed(2);
  fraisPortSpan.textContent = (frais / 100).toFixed(2);
  totalGeneralSpan.textContent = (total / 100).toFixed(2);
  paysLabel.textContent = pays;
}

// Doit rester identique aux tables de server.js, qui fait foi :
// ici on ne fait qu’AFFICHER le montant, le serveur le facture.
//
// Le port depend du POIDS : un album 350 g, un rituel 150 g, et un pack
// (album + rituel) 500 g.
//
// UNE TABLE PAR PREFIXE, et non plus un test « kit ou livre ». L'ancienne
// forme rangeait tout ce qui n'etait pas un kit parmi les albums : le
// pack aurait ete compte 350 g ici et 500 g sur le serveur, donc un port
// affiche de 8 EUR et un port facturé de 10. Un prefixe inconnu retombe
// sur le poids le plus LOURD, pour qu'un oubli coute a la boutique et
// jamais au client.
// Poids reels (8 decembre) : le rituel pesait 150 g dans cette table
// sans avoir jamais ete pese. Carte 2 g, pochon 4 g, et un contenu
// d'une douzaine de grammes -- noisettes, gland ou tranche de bois,
// qui se valent. 30 g, arrondi vers le haut.
const POIDS = { "livre-": 350, "kit-": 30, "pack-": 380 };
const POIDS_INCONNU = 380;
const POIDS_EMBALLAGE = 120;

function poidsArticle(id) {
  const prefixe = Object.keys(POIDS).find((p) => String(id).startsWith(p));
  return prefixe ? POIDS[prefixe] : POIDS_INCONNU;
}

function poidsDuPanier(panier) {
  return panier.reduce(
    (g, item) => g + poidsArticle(item.id) * item.quantity,
    POIDS_EMBALLAGE
  );
}

function calculerFraisDePort(pays, poids) {
  if (pays === "FR")
    return poids <= 500 ? 800 : poids <= 1000 ? 1000 : poids <= 2000 ? 1200 : 1800;
  if (pays === "LU") return poids <= 2000 ? 700 : 900;
  return poids <= 2000 ? 1700 : 3300;
}

// -------------------
// 🔄 Fonctions liées aux quantités
// -------------------
function changerQuantite(index, qte) {
  const panier = getPanier();
  const quantite = parseInt(qte, 10);

  if (isNaN(quantite) || quantite <= 0) {
    panier.splice(index, 1);
  } else {
    panier[index].quantity = quantite;
  }

  savePanier(panier);
  location.reload();
}

function supprimerArticle(index) {
  const panier = getPanier();
  panier.splice(index, 1);
  savePanier(panier);
  location.reload();
}

// -------------------
// 💳 Paiement Stripe
// -------------------
function initialiserPaiement() {
  const bouton = document.getElementById("payer");
  const selectPays = document.getElementById("pays");
  const notePersonnelle = document.getElementById("notePersonnelle"); // Récupère le champ de la note personnelle
  
  if (!bouton || !selectPays) return;

  bouton.addEventListener("click", async () => {
    const panier = getPanier();
    const pays = selectPays.value;
    const note = notePersonnelle.value;

    const response = await fetch("/create-checkout-session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cart: panier, country: pays, note_personnelle: note })
    });

    const data = await response.json();
    if (data.url) {
      window.location.href = data.url;
    } else {
      alert("Error while directing to payment. Contact me via my contact page. Thank you.");
    }
  });
}

// -------------------
// 🧹 Vider le panier
// -------------------
function initialiserViderPanier() {
  const bouton = document.getElementById("vider-panier");
  if (!bouton) return;

  bouton.addEventListener("click", () => {
    if (confirm("Empty your cart?")) {
      localStorage.removeItem("panier");
      updatePanierCompteur();
      location.reload();
    }
  });
}

// -------------------
// 🚀 Initialisation globale
// -------------------
document.addEventListener("DOMContentLoaded", () => {
  updatePanierCompteur();
  initialiserBoutonsAjouter();
  afficherPanier();
  initialiserPaiement();
  initialiserViderPanier();
  mettreAJourFraisEtTotal();

  const paysSelect = document.getElementById("pays");
  if (paysSelect) {
    paysSelect.addEventListener("change", mettreAJourFraisEtTotal);
  }
});
