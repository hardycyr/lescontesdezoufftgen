import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import Stripe from "stripe";

import fetch from "node-fetch";
import path from "path";
import { fileURLToPath } from "url";
import { TransactionalEmailsApi, SendSmtpEmail } from "@getbrevo/brevo";

dotenv.config();

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(cors());
// URLs decommissionnees : on retourne un statut HTTP 410 (Gone) au lieu
// du 404 par defaut. Google desindexe plus vite avec un 410 (signifie
// "supprime definitivement") qu'avec un 404 (qu'il considere parfois
// comme temporaire). A declarer AVANT express.static pour intercepter
// la requete avant qu'elle ne tombe dans le 404 statique.
const goneUrls = [
  "/support.html",
  "/support-en.html",
  "/meslivres.html",
  "/monhistoire.html",
  "/mystory.html",
  // "/presse.html" a ete remis en service le 12 decembre 2026 : l'Espace
  // presse existe de nouveau a cette adresse. Seule la version anglaise
  // reste supprimee, faute de page.
  "/press.html",
  "/lectures.html",
  "/lectures-en.html",
];
goneUrls.forEach((url) => {
  app.get(url, (req, res) => {
    res.status(410).type("text/plain").send("410 Gone — cette page a été supprimée.");
  });
});

// Redirections 301 (permanentes) : anciennes URLs renommees -> nouvelle URL.
// A declarer AVANT express.static. Un 301 transmet le referencement
// (link equity) de l'ancienne page vers la nouvelle et evite les liens casses.
const redirects301 = {
  "/narrative-objects.html": "/story-objects.html",
};
Object.entries(redirects301).forEach(([from, to]) => {
  app.get(from, (req, res) => res.redirect(301, to));
});

// Les pages des kits ont vecu une journee avant de devenir les rituels
// des objets narratifs. Redirection permanente : l'adresse a pu etre
// partagee ou indexee.
app.get("/kits.html", (req, res) => res.redirect(301, "/objetsnarratifs.html"));
app.get("/story-kits.html", (req, res) => res.redirect(301, "/story-objects.html"));

app.use(express.static("public"));

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ================= LES ENREGISTREMENTS A ECOUTER =====================
//
// Les enregistrements ne sont PAS dans public/ : tout ce qui s'y trouve est
// servi tel quel par express.static, et aucune condition ne serait possible.
// Ils vivent dans medias/, que seul ce fichier sait lire.
//
// Ce qu'on peut faire, et qu'on fait :
//   - refuser une requete qui ne vient pas d'une page du site, pour qu'une
//     adresse collee dans un navigateur ou partagee ne donne rien ;
//   - interdire toute mise en cache, pour qu'une version amelioree remplace
//     vraiment l'ancienne chez tout le monde, des le lendemain ;
//   - compter les ecoutes, sans cookie et sans adresse IP.
//
// Ce qu'on ne peut pas faire : empecher le telechargement. Un navigateur qui
// joue un son l'a recu. On decourage le geste facile, on ne l'interdit pas.
// Deux familles d'enregistrements, une seule porte. Les regles sont les
// memes pour les deux ; les dupliquer, c'est se condamner a n'en corriger
// qu'une le jour ou il faudra les changer.
const ENREGISTREMENTS = {
  // les huit mots-cles de chaque conte, francais puis luxembourgeois (53 s)
  mots: {
    dossier: "mots",
    pistes: {
      zouffarceur: "mf-zouffarceur.m4a",
      maison: "mf-maison.m4a",
      sanglier: "mf-sanglier.m4a",
      sorciere: "mf-sorciere.m4a",
    },
  },
  // les contes entiers lus a voix haute, en francais (6 a 9 minutes),
  // avec bruitages ; les repetitions de la premiere version sont corrigees
  conte: {
    dossier: "contes",
    pistes: {
      zouffarceur: "conte-zouffarceur.m4a",
      maison: "conte-maison.m4a",
      sanglier: "conte-sanglier.m4a",
      sorciere: "conte-sorciere.m4a",
    },
  },
  // les extraits proposes sur la page d'accueil et sur La collection :
  // ceux qu'Helene avait prepares pour la presse, 1 min 07 en francais
  // et 1 min 09 en luxembourgeois, repris tels quels. Une famille a part
  // plutot qu'une piste de plus, pour que la protection, le comptage et
  // l'absence de cache s'appliquent sans rien dupliquer.
  extrait: {
    dossier: "extraits",
    pistes: {
      sanglier: "extrait-sanglier.m4a",
    },
  },
  "extrait-lu": {
    dossier: "extraits",
    pistes: {
      sanglier: "lu-extrait-sanglier.m4a",
    },
  },
  // les memes contes en luxembourgeois. Une famille a part plutot qu'un
  // suffixe sur les cles : le jour ou une langue doit etre retiree, on
  // enleve un bloc au lieu de trier quatre lignes.
  "conte-lu": {
    dossier: "contes-lu",
    pistes: {
      zouffarceur: "lu-zouffarceur.m4a",
      maison: "lu-maison.m4a",
      sanglier: "lu-sanglier.m4a",
      sorciere: "lu-sorciere.m4a",
    },
  },
};

const ecoutes = Object.create(null);
// Le compte vit en memoire, donc il repart de zero a chaque
// deploiement et a chaque reveil du serveur. On retient l'instant
// du depart pour que le chiffre ne se fasse jamais passer pour un
// total depuis toujours. Le suivi durable, c'est Google Analytics,
// branche sur les lecteurs par /js/ecoutes.js.
const compteDepuis = new Date().toISOString();

app.get("/ecoute/:famille/:conte", (req, res) => {
  const fam = Object.prototype.hasOwnProperty.call(
    ENREGISTREMENTS, req.params.famille)
    ? ENREGISTREMENTS[req.params.famille]
    : null;
  if (!fam) return res.status(404).end();
  const fichier = Object.prototype.hasOwnProperty.call(
    fam.pistes, req.params.conte)
    ? fam.pistes[req.params.conte]
    : null;
  if (!fichier) return res.status(404).end();

  // Sec-Fetch-Site vaut "same-origin" quand une page du site demande le
  // media. Il vaut "none" quand l'adresse est tapee ou collee directement.
  // Les navigateurs anciens ne l'envoient pas : on retombe alors sur le
  // Referer, moins sur mais mieux que rien.
  const site = req.get("Sec-Fetch-Site");
  const ref = req.get("Referer") || "";
  const interne = site
    ? site === "same-origin" || site === "same-site"
    : ref.includes("lescontesdezoufftgen") || ref.includes("localhost");
  if (!interne) {
    return res
      .status(403)
      .type("text/plain")
      .send("403 — ces enregistrements s'ecoutent sur lescontesdezoufftgen.com");
  }

  // On ne compte qu'au premier morceau demande : un navigateur redemande le
  // fichier par tranches, et chaque tranche n'est pas une ecoute.
  const plage = req.get("Range");
  if (!plage || /bytes=0-/.test(plage)) {
    const cle = `${req.params.famille}/${req.params.conte}`;
    ecoutes[cle] = (ecoutes[cle] || 0) + 1;
  }

  // Jamais de cache : le jour ou un enregistrement est refait, personne ne
  // reste sur l'ancien.
  res.set({
    "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
    "Content-Disposition": "inline",
    "X-Content-Type-Options": "nosniff",
    "Content-Type": "audio/mp4",
  });
  res.sendFile(path.join(__dirname, "medias", fam.dossier, fichier));
});

// Le compteur, lisible seulement depuis le serveur lui-meme.
app.get("/ecoute/compteur", (req, res) => {
  const site = req.get("Sec-Fetch-Site");
  if (site && site !== "same-origin") return res.status(404).end();
  res.json({ depuis: compteDepuis, ecoutes });
});



// ---------------------------------------------------------------------------
// DESTINATIONS DES QR CODES IMPRIMES DANS LES ALBUMS 2026
//
// Ces adresses seront gravees dans des milliers d'exemplaires pour des annees.
// ELLES NE DOIVENT JAMAIS CHANGER. Si une page est renommee un jour, garder ici
// une redirection plutot que de casser le QR : un livre imprime ne se corrige
// pas.
//
// Un seul mot apres le nom du site : l'adresse est imprimee EN TOUTES LETTRES
// sous chaque QR (un code ne se lit pas quand la page est abimee, mal eclairee,
// ou quand le lecteur n'a pas de smartphone), et une adresse courte s'y pose
// sans enlaidir la page.
// ---------------------------------------------------------------------------
// La page d'impression de chaque adresse a ete relevee en decodant les QR
// codes des quatre blocs envoyes a l'imprimeur. Cette liste est exhaustive :
// aucune autre adresse n'est gravee.
const QR_IMPRIMES = {
  "/zouffarceur": "livre/petit-zouffarceur.html", // Le Petit Zouffarceur, p. 25
  "/maison": "livre/la-maison.html", // La Maison du Petit Zouffarceur, p. 25
  "/sanglier": "livre/papa-sanglier.html", // Papa Sanglier, p. 25
  "/sorciere": "livre/la-sorciere.html", // La Sorciere de la frontiere, p. 27
  "/gland": "gland.html", // La Maison du Petit Zouffarceur, p. 28 — le modele a imprimer
};
Object.entries(QR_IMPRIMES).forEach(([url, fichier]) => {
  app.get(url, (req, res) => {
    res.sendFile(path.join(__dirname, "public", ...fichier.split("/")));
  });
});

// Adresses courtes de confort, qui ne sont imprimees NULLE PART. Celles-ci
// peuvent etre renommees ou supprimees sans casser un livre : c'est toute la
// difference avec la table ci-dessus, et c'est pour cela qu'elles en sortent.
const RACCOURCIS = {
  "/audios": "audios.html",
  "/listen": "listen.html", // la meme page, en anglais
};
Object.entries(RACCOURCIS).forEach(([url, fichier]) => {
  app.get(url, (req, res) => {
    res.sendFile(path.join(__dirname, "public", ...fichier.split("/")));
  });
});

// Filet de securite : l'adresse imprimee sous le QR est « /sorciere », sans
// accent, parce qu'une URL accentuee devient « sorci%C3%A8re » des qu'on la
// copie et se tape mal selon les claviers. Mais le conte s'appelle « La
// Sorciere de la frontiere » : taper l'accent est le reflexe naturel. On
// accepte donc la forme accentuee en silence. Elle n'est imprimee nulle part.
app.get("/sorcière", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "livre", "la-sorciere.html"));
});

// Anciennes adresses longues, conservees : elles ne sont imprimees nulle part,
// mais elles ont circule pendant la mise au point et ne coutent rien a garder.
const LIVRES_QR = [
  "petit-zouffarceur",
  "la-maison",
  "papa-sanglier",
  "la-sorciere",
];
app.get("/livre/:nom", (req, res, next) => {
  // liste blanche : aucun nom hors de cette liste n'atteint le disque
  if (!LIVRES_QR.includes(req.params.nom)) return next();
  res.sendFile(path.join(__dirname, "public", "livre", `${req.params.nom}.html`));
});

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
const RECAPTCHA_SECRET_KEY = process.env.RECAPTCHA_SECRET_KEY;

const brevoApiKey = process.env.BREVO_API_KEY;

const brevoEmailApi = new TransactionalEmailsApi();
// le SDK stocke la clé ici :
brevoEmailApi.authentications.apiKey.apiKey = brevoApiKey;

// expéditeur principal (doit exister/être validé dans Brevo)
const BREVO_SENDER_EMAIL =
  process.env.BREVO_SENDER_EMAIL || "contact@lescontesdezoufftgen.fr";
const BREVO_SENDER_NAME =
  process.env.BREVO_SENDER_NAME || "Les contes de Zoufftgen";

// ====================== LE CATALOGUE, COTE SERVEUR ======================
//
// C'est ICI que vivent les prix reels. Les « data-prix » des pages ne servent
// plus qu'a remplir le panier affiche ; ils ne decident plus de rien.
//
// POUR CHANGER UN PRIX : le changer ici ET dans les pages. Si les deux
// divergent, la commande passe quand meme (au prix de cette table) mais un
// avertissement est ecrit dans le journal du serveur, pour que l'oubli se
// voie.
// Le POIDS sert au calcul des frais de port.
//
//   album   350 g -- chiffre d'Helene
//   rituel   30 g -- carte 2 g, pochon de lin 4 g, et le contenu
//                    une douzaine de grammes : Helene confirme le
//                    8 decembre que les tranches de bois pesent
//                    autant que les cinq ou six noisettes, donc
//                    les quatre rituels se valent. Arrondi vers le
//                    haut, la marge protege la boutique.
//
// Les 150 g d'avant n'etaient pas une mesure : je les avais poses
// le 18 novembre pour que le calcul tourne, et ils sont restes.
// Ils surevaluaient le rituel d'un facteur cinq, assez pour faire
// changer de tranche postale a tort.
const CATALOGUE = {
  "livre-1": { nom: "Le Petit Zouffarceur", prix: 2500, poids: 350 },
  "livre-2": { nom: "La Maison du Petit Zouffarceur", prix: 2500, poids: 350 },
  "livre-3": { nom: "Papa Sanglier et sa dent en or", prix: 2500, poids: 350 },
  "livre-4": { nom: "La Sorcière de la frontière", prix: 2500, poids: 350 },
  // Les identifiants restent kit-N : ils ne sont jamais affiches, mais
  // ils dorment dans le panier de qui en a mis un avant le changement
  // de nom. Les libelles, eux, sont ceux imprimes sur les cartes.
  "kit-1": { nom: "Le rituel des noisettes", prix: 800, poids: 30 },
  "kit-2": { nom: "Une maison à planter", prix: 800, poids: 30 },
  "kit-3": { nom: "Sur les traces de Papa Sanglier", prix: 800, poids: 30 },
  "kit-4": { nom: "Le talisman anti-vol de doudous", prix: 800, poids: 30 },

  // LES PACKS, decides le 8 decembre 2026.
  //
  // Un rituel seul ne se vend pas : on ne comprend ce que c'est qu'en
  // tenant l'album. Il est donc propose la ou il a un sens, sur la fiche
  // de son conte, pour 5 EUR de plus que l'album seul.
  //
  // UN SEUL ARTICLE, et non deux lignes de panier : une seule decision
  // pour l'acheteur, un seul prix, rien a calculer.
  //
  // 380 g = 350 (album) + 30 (rituel). Avec les 120 g d'emballage le
  // colis fait 500 g : la premiere tranche Colissimo s'arrete a 500 g
  // INCLUS, donc le port reste a 8 EUR -- mais A UN GRAMME PRES.
  //
  // C'est POIDS_EMBALLAGE qui decide. Helene tranche le 8 decembre :
  // on part du principe que le colis reste sous les 500 g, et on ne
  // pese pas. Les chiffres ci-dessus donnent exactement 500 g, donc
  // 8 EUR -- la decision est deja tenue, rien a corriger.
  "pack-1": {
    nom: "Le Petit Zouffarceur + Le rituel des noisettes",
    prix: 3000,
    poids: 380,
  },
  "pack-2": {
    nom: "La Maison du Petit Zouffarceur + Une maison à planter",
    prix: 3000,
    poids: 380,
  },
  "pack-3": {
    nom: "Papa Sanglier et sa dent en or + Sur les traces de Papa Sanglier",
    prix: 3000,
    poids: 380,
  },
  "pack-4": {
    nom: "La Sorcière de la frontière + Le talisman anti-vol de doudous",
    prix: 3000,
    poids: 380,
  },
};

// Compte une fois par colis, et c'est le seul chiffre non mesure de
// tout le calcul du port. Helene a choisi de ne pas peser et de
// partir du principe que le colis reste sous les 500 g : a 120 g un
// pack fait 500 g pile, donc 8 EUR, et c'est bien ce qu'elle veut.
//
// A ne rouvrir que si La Poste refacture un colis : ce serait le
// signe que l'emballage pese plus de 120 g, et c'est ici qu'on
// corrigerait.
const POIDS_EMBALLAGE = 120;

// ====================== STRIPE ======================

app.post("/create-checkout-session", async (req, res) => {
  console.log("📦 Body reçu :", req.body);

  const { cart, country, note_personnelle, lang } = req.body;

  console.log("Note personnelle reçue:", note_personnelle);

  if (!cart || !Array.isArray(cart)) {
    console.error("❌ Cart invalide :", cart);
    return res.status(400).json({ error: "Panier manquant ou invalide" });
  }

  if (cart.length === 0) {
    return res.status(400).json({ error: "Panier vide" });
  }

  try {
    // Le panier dit QUOI et COMBIEN. Le catalogue dit le nom et le prix.
    const line_items = [];
    let totalQuantity = 0;
    let poidsTotal = POIDS_EMBALLAGE;

    for (const item of cart) {
      // hasOwnProperty, et pas CATALOGUE[id] directement : un identifiant
      // comme « constructor » ou « __proto__ » existe sur tout objet et
      // renverrait quelque chose de non nul, donc un article sans prix.
      const connu =
        item && typeof item.id === "string" &&
        Object.prototype.hasOwnProperty.call(CATALOGUE, item.id);
      const article = connu ? CATALOGUE[item.id] : null;
      if (!article) {
        console.error("\u274c Article inconnu :", item && item.id);
        return res.status(400).json({ error: "Article inconnu dans le panier" });
      }

      // Un ecart entre la page et le catalogue n'arrete pas la vente, mais il
      // ne doit pas passer inapercu : c'est presque toujours un prix change
      // d'un seul cote.
      if (item.price !== undefined && item.price !== article.prix) {
        console.warn(
          `\u26a0\ufe0f ${item.id} : la page annonce ${item.price}, le catalogue ${article.prix}`
        );
      }

      // 1 au minimum, 5 au maximum, et jamais une quantite fantaisiste.
      const quantite = Math.min(
        Math.max(parseInt(item.quantity, 10) || 1, 1),
        5
      );
      totalQuantity += quantite;
      poidsTotal += (article.poids || 350) * quantite;

      line_items.push({
        price_data: {
          currency: "eur",
          product_data: { name: article.nom },
          unit_amount: article.prix,
        },
        quantity: quantite,
      });
    }

    let shippingCost = 0;

    // Tranches de POIDS, et non plus de nombre d'articles : un kit
    // pese 150 g, un album 350 g, et les tarifs postaux changent au
    // poids. Tarifs releves par Helene (laposte.fr et post.lu).
    //
    //   France     → Colissimo : 500 g 7,59 · 1 kg 9,59 · 2 kg 11,19
    //                             · 5 kg 17,39
    //   Luxembourg → POST national : 2 kg 7 · 10 kg 9
    //   Europe     → POST zone 2  : 2 kg 16 · 10 kg 45
    //
    // La regle d'expedition : la France depuis la France, le Luxembourg
    // et l'Europe depuis le Luxembourg — Helene passe la frontiere tous
    // les matins.
    //
    // ATTENTION a l'Europe au-dela de 2 kg : POST saute de 16 a 45 €.
    // Deux colis de moins de 2 kg coutent 32 €. On facture 33, et ce
    // jour-la il faut vraiment expedier DEUX paquets.
    if (country === "FR") {
      shippingCost =
        poidsTotal <= 500 ? 800 :
        poidsTotal <= 1000 ? 1000 :
        poidsTotal <= 2000 ? 1200 : 1800;
    } else if (country === "LU") {
      shippingCost = poidsTotal <= 2000 ? 700 : 900;
    } else if (country === "UE") {
      shippingCost = poidsTotal <= 2000 ? 1700 : 3300;
    } else {
      // Le reste du monde ne passe pas par le paiement en ligne : la
      // zone 5 de POST coute 85 EUR le colis, soit trois fois le prix
      // d'un album. Ces commandes se traitent a la main, sur devis.
      return res.status(400).json({
        error:
          "Livraison hors Europe : merci de nous ecrire pour un devis.",
      });
    }

    line_items.push({
      price_data: {
        currency: "eur",
        product_data: { name: `Frais de port (${country})` },
        unit_amount: shippingCost,
      },
      quantity: 1,
    });

    const isEn = lang === "en";
    const baseUrl = "https://www.lescontesdezoufftgen.com";

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      line_items,
      mode: "payment",
      customer_creation: "always",
      shipping_address_collection: {
        allowed_countries: [
          "AC","AD","AE","AF","AG","AI","AL","AM","AO","AQ","AR","AT","AU","AW","AX","AZ",
          "BA","BB","BD","BE","BF","BG","BH","BI","BJ","BL","BM","BN","BO","BQ","BR","BS","BT","BV","BW","BY","BZ",
          "CA","CD","CF","CG","CH","CI","CK","CL","CM","CN","CO","CR","CV","CW","CY","CZ",
          "DE","DJ","DK","DM","DO","DZ",
          "EC","EE","EG","EH","ER","ES","ET",
          "FI","FJ","FK","FO","FR",
          "GA","GB","GD","GE","GF","GG","GH","GI","GL","GM","GN","GP","GQ","GR","GS","GT","GU","GW","GY",
          "HK","HN","HR","HT","HU",
          "ID","IE","IL","IM","IN","IO","IQ","IS","IT",
          "JE","JM","JO","JP",
          "KE","KG","KH","KI","KM","KN","KR","KW","KY","KZ",
          "LA","LB","LC","LI","LK","LR","LS","LT","LU","LV","LY",
          "MA","MC","MD","ME","MF","MG","MK","ML","MM","MN","MO","MQ","MR","MS","MT","MU","MV","MW","MX","MY","MZ",
          "NA","NC","NE","NG","NI","NL","NO","NP","NR","NU","NZ",
          "OM","PA","PE","PF","PG","PH","PK","PL","PM","PN","PR","PS","PT","PY",
          "QA","RE","RO","RS","RU","RW",
          "SA","SB","SC","SD","SE","SG","SH","SI","SJ","SK","SL","SM","SN","SO","SR","SS","ST","SV","SX","SZ",
          "TC","TD","TF","TG","TH","TJ","TK","TL","TM","TN","TO","TR","TT","TV","TW","TZ",
          "UA","UG","US","UY","UZ",
          "VA","VC","VE","VG","VN","VU",
          "WF","WS","XK","YE","YT","ZA","ZM","ZW"
        ],
      },
      locale: isEn ? "en" : "fr",
      success_url: isEn ? `${baseUrl}/success-en.html` : `${baseUrl}/success.html`,
      cancel_url: isEn ? `${baseUrl}/cancel-en.html` : `${baseUrl}/cancel.html`,
      metadata: {
        note_personnelle: note_personnelle || "Aucune note",
        cart_items_count: cart.length,
      },
    });

    console.log("✅ Session Stripe créée :", session);

    res.json({ url: session.url });
  } catch (error) {
    console.error("Erreur Stripe :", error.message);
    res.status(500).json({ error: "Échec de la création de la session." });
  }
});

// ====================== CONTACT ======================

app.post("/contact.html", async (req, res) => {
  console.log("📨 Requête contact reçue :", req.body);

  const { name, email, message } = req.body;
  const recaptcha = req.body.recaptcha || req.body["g-recaptcha-response"];

  if (!name || !email || !message || !recaptcha) {
    console.log("⛔ Champs manquants :", { name, email, message, recaptcha });
    return res
      .status(400)
      .json({ success: false, message: "Champs manquants." });
  }

  // 🔍 Vérifie le captcha auprès de Google
  try {
    const captchaVerification = await fetch(
      "https://www.google.com/recaptcha/api/siteverify",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: `secret=${RECAPTCHA_SECRET_KEY}&response=${recaptcha}`,
      }
    );

    const captchaResult = await captchaVerification.json();
    console.log("✅ Réponse reCAPTCHA :", captchaResult);

    if (!captchaResult.success) {
      console.log("⛔ Échec reCAPTCHA :", captchaResult["error-codes"]);
      return res.status(400).json({
        success: false,
        message: "Échec de la vérification reCAPTCHA.",
      });
    }
  } catch (err) {
    console.error("Erreur lors de l'appel reCAPTCHA :", err);
    return res.status(500).json({
      success: false,
      message:
        "Erreur lors de la vérification reCAPTCHA. Veuillez réessayer plus tard.",
    });
  }

  // ✅ Construction du mail Brevo
  try {
    const sendSmtpEmail = new SendSmtpEmail();

    // L’expéditeur doit être une adresse validée dans Brevo
    sendSmtpEmail.sender = {
      name: "Les Contes de Zoufftgen",
      email: "contact@lescontesdezoufftgen.com", 
    };

    // Destinataire : ton adresse perso
    sendSmtpEmail.to = [
      {
        email: "helene.ag@hotmail.com",
        name: "Hélène Hardy",
      },
      {
        email: "cyrille.hardy@gmail.com",
        name: "Cyrille Hardy",
      },
      {
        email: "lescontesdezoufftgen@gmail.com",
        name: "Les Contes de Zoufftgen",
      }
    ];

    sendSmtpEmail.replyTo = {
      email,
      name,
    };

    sendSmtpEmail.subject = "Nouveau message depuis le site lescontesdezoufftgen.com";
    sendSmtpEmail.htmlContent = `
      <html>
        <body>
          <h2>Nouveau message depuis le formulaire de contact</h2>
          <p><strong>Nom :</strong> ${name}</p>
          <p><strong>Email :</strong> ${email}</p>
          <p><strong>Message :</strong></p>
          <p>${message.replace(/\n/g, "<br>")}</p>
        </body>
      </html>
    `;

    const brevoResponse = await brevoEmailApi.sendTransacEmail(sendSmtpEmail);
    console.log("✅ E-mail envoyé avec succès via Brevo :", brevoResponse);

    return res.json({
      success: true,
      message: "Votre message a bien été envoyé !",
    });
  } catch (error) {
    console.error("Erreur d'envoi via Brevo :", error);
    return res.status(500).json({
      success: false,
      message:
        "Erreur lors de l'envoi du message. Vous pouvez aussi écrire directement à helene.ag@hotmail.com.",
    });
  }
});


// ====================== SERVEUR ======================

const PORT = process.env.PORT || 3000;
app.listen(PORT, () =>
  console.log(`Serveur en ligne sur le port ${PORT}`)
);

// ====================== OPTIONNEL : confirmation commande ======================

async function envoyerEmailConfirmation(clientEmail, cart, country, total) {
  const itemsList = cart
    .map((item) => `- ${item.name} x ${item.quantity}`)
    .join("<br>");

  try {
    const resBrevo = await brevoEmailApi.sendTransacEmail({
      sender: {
        email: BREVO_SENDER_EMAIL,
        name: BREVO_SENDER_NAME,
      },
      to: [{ email: clientEmail }],
      subject: "Merci pour votre commande !",
      htmlContent: `
        <h2>🎉 Merci pour votre achat !</h2>
        <p>Voici le récapitulatif de votre commande :</p>
        <p>${itemsList}</p>
        <p><strong>Pays de livraison :</strong> ${country}</p>
        <p><strong>Total :</strong> ${(total / 100).toFixed(2)} €</p>
        <br>
        <p>Nous vous contacterons rapidement pour l'expédition !</p>
      `,
    });

    console.log(
      "✅ E-mail de confirmation envoyé :",
      resBrevo?.body?.messageId || resBrevo
    );
  } catch (error) {
    console.error(
      "Erreur d'envoi de l'e-mail de confirmation via Brevo :",
      error?.response?.body || error
    );
  }
}
