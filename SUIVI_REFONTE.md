# Suivi de la refonte éditoriale — Les Contes de Zoufftgen

Document de travail, tenu à jour à chaque lot.
Sources : `Cahier_des_charges_Contes_de_Zoufftgen_MAJ.docx` (textes validés)
et `Guide_operationnel_refonte_Claude_MAJ (1).docx` (priorités).

---

## Architecture réelle du site

HTML statique servi par Express (`server.js`), **sans gabarit** : l'en-tête,
le menu, le sélecteur de langue et le pied de page sont **recopiés dans chaque
fichier**. Toute modification de navigation doit donc être portée page par page.

| Rôle | Page FR | Page EN |
|---|---|---|
| Accueil | `index.html` | `index-en.html` |
| La collection | `collection.html` | `mybooks.html` |
| Objets narratifs | `objetsnarratifs.html` | `story-objects.html` |
| Écoles & collectivités | `interventions.html` | `author-visits.html` |
| L'univers | `univers.html` | `universe.html` |
| Parutions & Rencontres | `parutions.html` | `news-and-events.html` |
| Le projet | `projet.html` | `the-project.html` |
| À propos | `apropos.html` | `about.html` |
| Contact | `contact.html` | `contact-en.html` |
| Écouter | `audios.html` | `listen.html` |
| Où trouver les albums | `ou-trouver-les-albums.html` | `where-to-find-the-books.html` |
| **Espace presse** | **à créer** | — |

Fiches d'album : `public/livre/*.html` (atterrissage des QR codes imprimés).
Boutique : `public/boutique/*.html`, panier dans `public/js/panier.js`.

### Points sensibles à ne pas casser
- **QR codes imprimés** : `/zouffarceur`, `/maison`, `/sanglier`, `/sorciere`,
  `/gland` (+ `/sorcière` accentué). Table `QR_IMPRIMES` de `server.js`.
  Ces adresses sont gravées dans les livres : **jamais** les renommer.
- **Audios** : servis par la route `/ecoute/:famille/:conte`, pas par des
  fichiers statiques. Familles : `conte`, `conte-lu`, `mots`.
- **Stripe / panier** : non touché par cette refonte. Aucun tarif modifié.
- **Analytics** : `gtag` G-YF42H2CYXX, événements d'écoute dans `js/ecoutes.js`.

### Sauvegarde et retour arrière
Le dossier est un dépôt git. Chaque lot est **un commit séparé**, et rien n'est
en ligne tant que je n'ai pas poussé : le déploiement se déclenche au `push`.
Retour arrière : `git revert <commit>` puis push, ou `git reset --hard <commit>`
avant tout push.

---

## Lots

### Lot A — Accueil, Le projet, À propos
**Fait, vérifié en local, non publié.**

- `index.html` — accroche, deux paragraphes d'introduction, signature, lien
  secondaire vers les écoutes, bandeau des quatre axes. Métadonnées (description,
  mots-clés, Open Graph, Twitter) alignées sur le nouveau positionnement.
- `projet.html` — les six sections du cahier des charges, dans l'ordre, texte
  pour texte. Résumé redondant de bas de page **supprimé** (demandé), et ses
  règles CSS devenues inutiles retirées avec lui. Les quatre photos déjà
  présentes sont conservées et replacées auprès de la section qu'elles
  illustrent. Bouton « Découvrir la collection » + deux liens discrets.
- `apropos.html` — H1 « Hélène Hardy », quatre sections, citation détachée,
  courriel en lien, mention Agostinis conservée.
- `styles.css` — `.hero-accroche` et `.hero-lien-second` ajoutés.
  `.hero-tags` : la règle forçait **une seule ligne** ; le nouveau bandeau est
  bien plus long et débordait la colonne. Il revient maintenant à la ligne.

Les textes ont été **extraits du .docx par script**, pas retapés : aucun risque
de faute de recopie. Vérifié dans un navigateur, en 1280 px et en 375 px :
pas de débordement horizontal, liens internes tous valides, italiques correctes.

**Relevé en passant, pas corrigé** (hors lot) : le corps de texte de
`projet.html` est en `text-align: justify`. Sur téléphone, ça creuse de
grands blancs entre les mots. À regarder après le jury.

### Extrait audio sur la page d'accueil (12 décembre 2026)

Le lien secondaire du hero, « Écouter un extrait des contes », n'envoie
plus sur `/audios.html` : il ouvre une fenêtre d'écoute **par-dessus la
page**, avec les deux extraits de *Papa Sanglier et sa dent en or*,
français et luxembourgeois.

- **Les extraits** : `medias/extraits/extrait-sanglier.m4a` et
  `lu-extrait-sanglier.m4a`, 39,6 s chacun, 96 kb/s. C'est l'ouverture
  du conte (8 s de musique puis la voix), coupée au milieu d'une pause
  présente dans les deux mixages au même instant (39,289 s en FR,
  39,292 s en LU), avec un fondu de sortie de 1,5 s.
  **À refaire si un conte est remixé.**
- **Les adresses** : `/ecoute/extrait/sanglier` et
  `/ecoute/extrait-lu/sanglier`, deux familles de plus dans `server.js`.
  Elles héritent ainsi de la protection contre le lien direct, de
  l'absence de cache et du comptage, sans rien dupliquer.
- **La mesure** : `js/ecoutes.js` range les extraits sous `extrait_fr` et
  `extrait_lu`, séparés des contes entiers, pour ne pas casser la série
  commencée le 29 novembre.
- **Pourquoi une fenêtre et non un dépliage sur place** : le bloc du hero
  est en position fixe, centré verticalement, et occupe déjà 672 px sur
  900 — il ne reste que 94 px au-dessus et 134 en dessous. Un panneau
  déplié aurait été rogné en haut et en bas.
- **Sans JavaScript**, le lien reste un vrai lien vers `/audios.html`.
- La durée est annoncée dans l'intitulé (« 40 s ») plutôt que par un
  préchargement : précharger ferait compter une écoute à chaque visite
  de l'accueil.

Vérifié en navigateur : ouverture, lecture FR et LU (durée lue à 39,6 s),
fermeture par la croix, par Échap et par le fond, son coupé et remis à
zéro à chaque fermeture. 1280 × 900 et 375 × 812, sans débordement.

**À faire** : la même chose sur `index-en.html`, qui garde l'ancien lien.

## Lot B — La collection, L'univers, Objets narratifs
À faire.

### Lot C — Écoles & collectivités, Parutions & Rencontres, Espace presse
À faire. L'Espace presse est une **page nouvelle** ; ses textes sont des
propositions à valider avant publication, et aucun contenu de presse ne sera
diffusé sans droits vérifiés.

### Lot D — Navigation, pied de page, liens internes
À faire. Ajouter l'Espace presse au pied de page uniquement, pas au menu.

---

## Visuels à fournir (emplacements prévus)

| Page | Emplacement | Attendu | Proportions |
|---|---|---|---|
| Accueil | fond | visuel forestier conservé | — |
| Le projet | bandeau | conservé (vue drone du village) | panoramique |
| Le projet | §2 | observer / imaginer / illustrer / raconter | 4 vignettes carrées |
| Le projet | §3 | défense de sanglier, vieux chêne | paysage |
| À propos | portrait | portrait actuel conservé | portrait |
| À propos | §2 | toi en illustration, au tour à bois | paysage |

Tant qu'une photo manque, la mise en page se passe d'elle : **aucun cadre vide,
aucun visuel provisoire**.

---

## Décisions prises

- **Lien « Écouter un extrait des contes »** (accueil) → `/audios.html`, la page
  qui liste déjà les écoutes FR et LU. Les extraits dédiés de 30 à 45 secondes
  demandés par le cahier des charges n'existent pas encore comme fichiers :
  à produire plus tard, puis le lien pourra pointer dessus.
- **Pas de lecture automatique** nulle part : respecté, les lecteurs existants
  sont déjà en `preload="none"`.
- **Aucun lien vers l'Espace presse** avant que la page existe (lot C).

## En attente de ta décision

- **Pages anglaises** : le cahier des charges ne donne que les textes français.
  Les pages EN gardent pour l'instant leurs anciens textes, donc **le site est
  désaccordé entre les deux langues**. Dis-moi si je traduis au fil des lots ou
  après le jury.
- Tarifs, durée des rencontres en crèche, dates de parution, destination des
  albums de Roeser, droits des médias : non publiés tant que non confirmés.
