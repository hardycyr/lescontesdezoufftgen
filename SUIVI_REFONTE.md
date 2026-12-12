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
**Fait, vérifié, publié le 12 décembre 2026.**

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

## Lots B, C et D — tout le reste du cahier
**Fait et publié le 12 décembre 2026.**

Hélène a demandé d'enchaîner sans validation intermédiaire, pour aller plus
vite avant le jury. Les photos ne sont pas touchées : elles arrivent ensuite.

### `collection.html` — La collection
Les cinq sections du cahier, dans l'ordre. Les quatre résumés d'album sont
remplacés par ceux du cahier. **Conservés** : les photos de couverture, les
boutons « Découvrir le livre », la section qualité matérielle et les trois
points de vente. **Ajouté** : le bloc d'écoute FR/LU, là où le cahier le
demande (« Deux langues, un même imaginaire »). Deux phrases d'envoi sont
sorties du corps de texte, en italique centrée, pour que la page respire.

### `objetsnarratifs.html` — Objets narratifs
« À venir » **supprimée** et « Des objets à part entière » **fondue dans
l'introduction**, comme demandé. « Premières formes » devient
« Quelqu'un habite ici », avec les cinq paragraphes du cahier. Les quatre
fiches de rituel sont reprises **telles quelles** — prix, boutons panier et
attributs `data-*` intacts — seule leur description change.
**Nouveau : Le Coffret du Chêne**, sans prix ni bouton d'achat (voir plus bas).
« Un travail lent, en petites séries » reste en fin de page.

### `univers.html` — L'univers
Le cahier donne un récit, la page avait une galerie : les deux sont
entrelacés. Les neuf comparaisons photo/illustration sont **conservées et
regroupées** selon le cahier — Zoufftgen (ferme, chêne, rue, maison
forestière, parc, mairie), puis la Borne, puis Roeser et l'Alzette.
Le chapeau portait ses styles en attribut `style=` : ils sont revenus dans
la feuille de la page.

### `interventions.html` — Écoles & collectivités
**Le titre change** : « Faire entrer un conte dans votre classe » devient
« Quand les contes viennent à la rencontre des enfants ». L'ancien titre ne
couvrait plus la page, qui parle maintenant de crèches, de bibliothèques et
de projets de collectivités. **L'adresse ne bouge pas.**

**Les crèches reviennent** (confirmé par Hélène le 12 décembre) : troisième
format, « Les premières rencontres avec les contes ». Lecture contée seule,
**aucun atelier**, et **aucune durée annoncée** tant qu'elle n'a pas tranché
le cycle court. Les rituels sont confiés aux adultes référents.

Les trois ateliers portent enfin **les mots d'Hélène** et non mes brouillons.
Le déroulé détaillé de la lecture contée est **gardé sous** le résumé du
cahier : un directeur demande toujours ce qui remplit l'heure. Les quatre
blocs « un conte, une rencontre », les références et la plaquette sont
conservés. **Aucun tarif sur la page**, comme convenu. Les sous-titres qui
portaient leurs styles en attribut `style=` ont une classe maintenant.

### `parutions.html` — Parutions & Rencontres
**Agenda vidé** : les trois marchés de fin novembre et début décembre sont
passés, ils descendent en archive. Seul Peppange reste (10-12 décembre).
**Il faut tes prochaines dates** — sinon la page s'ouvrira sur un agenda vide.
**Nouveau** : la frise 2023 → 2026, et la section Roeser avec la comparaison
photo/illustration du village. **MultiPerspectives n'est pas mentionné**,
ni la candidature.

### `presse.html` — Espace presse (page nouvelle)
Trois notices : L'essentiel Radio (7 décembre 2026), Le Républicain Lorrain
(décembre 2025, décembre 2023). **L'enregistrement radio n'est pas diffusé**
— il appartient à la station. Les ressources médias sont annoncées **sur
demande par courriel** : le dossier général n'existe pas encore en PDF, et le
dossier de candidature ne doit pas servir. Une note précise les crédits et
les conditions de reproduction.

`/presse.html` était déclaré **410 Gone** dans `server.js` depuis la
suppression de l'ancienne page : la ligne est retirée. `/press.html`
(anglais) reste supprimée, faute de page.

### Navigation et pied de page
« Espace presse » ajouté au **pied de page des 21 pages françaises**, et pas
au menu : il compte déjà huit entrées, et un journaliste cherche en bas.
Ajouté au `sitemap.xml`.

### Contrôles passés
Un seul `<h1>` par page, aucune italique imbriquée ou cassée, toutes les
images présentes sur le disque, tous les liens internes valides, balises
équilibrées, aucune note `INTÉGRATION` du cahier échappée dans une page.
Aucun débordement horizontal en 1280 × 900 ni en 375 × 812, sur les sept
pages. Les quatre boutons panier des rituels répondent toujours.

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
| La collection | « au-delà des pages » | dessiner et imaginer, jouer et observer, découvrir le patrimoine, explorer la nature | 4 vignettes |
| Objets narratifs | « Quelqu'un habite ici » | illustration, tournage sur bois, objet terminé, dessin d'enfant | séquence de 4 |
| Objets narratifs | Coffret du Chêne | coffret ouvert, la feuille dorée | paysage |
| Objets narratifs | les quatre rituels | photos authentiques (celles en place datent) | carré |
| L'univers | — | carte illustrée du territoire, à moyen terme | panoramique |

Tant qu'une photo manque, la mise en page se passe d'elle : **aucun cadre vide,
aucun visuel provisoire**.

**Tranché le 12 décembre : on la laisse.** `images/La-collection/univers.webp`
porte un panneau où on lit « Sulfigen » — de l'IA visible, en pleine page de
la collection. Signalé à Hélène, qui préfère attendre la nouvelle série de
photos plutôt que de laisser un trou. **Ne pas le lui resignaler** ; elle
part avec la prochaine fournée.

---

## Décisions prises

- **Pas de lecture automatique** nulle part ; les lecteurs sont en
  `preload="none"`, la durée est écrite à côté de la langue.
- **Les extraits audio** sont servis par les mêmes routes protégées que les
  contes entiers, et comptés à part dans Analytics.
- **Espace presse au pied de page**, pas au menu.
- **Aucun tarif sur le site**, seulement dans la plaquette PDF.
- **Le titre de la page Écoles & collectivités change**, pas son adresse.
- **Le registre des nouveaux textes reste en l'état** (12 décembre). Je lui ai
  signalé qu'ils sonnent plus « dossier de candidature » que « site pour les
  familles » ; elle le sait et verra plus tard. **Ne pas y revenir** tant
  qu'elle ne le demande pas : la mise en page compense déjà par les phrases
  d'envoi et les séparateurs.

## Publié le 12 décembre 2026

Toute la refonte éditoriale est en ligne. Vérifié sur le site public après
déploiement : les sept pages répondent, le dossier de presse se télécharge,
la fenêtre d'écoute de l'accueil s'ouvre et joue l'extrait (39,6 s lues),
le nom de la journaliste n'apparaît plus nulle part.

**Prochaine étape : les photos.** Les emplacements sont prêts, c'est un
remplacement de fichier et non une remise en page.

## Coffret du Chêne — 12 décembre 2026

Cinq photos posées **à titre provisoire** et le prix fixé à **150 €** :
coffret ouvert, feuille dorée, marque du couvercle, cachet de cire,
dédicace. Elles remplacent un bloc qui n'avait aucune image.

Deux choses à savoir :

- **La dédicace est recadrée.** La page entière porte le prénom d'un
  enfant ; la vignette en ligne ne montre que le balai et la signature.
  Ne jamais remettre la photo entière.
- **Le coffret ne passe pas par le panier.** Le bouton mène au
  formulaire de contact. Le port est calculé au poids et la table
  s'arrête à 2 kg (18 € en France, 9 € au Luxembourg au-delà) : un
  coffret en bois avec quatre albums pèse bien davantage et serait
  sous-facturé. Pour le vendre en ligne il faut son poids réel, savoir
  s'il s'expédie ou se remet en main propre, puis une entrée dans le
  catalogue de `server.js`.

## En attente de ta décision

- **Tes prochaines dates de rencontre.** Tranché le 12 décembre :
  **Peppange reste affiché tant qu'il n'y a rien d'autre**, « ça anime ».
  Ne pas le descendre en archive de sa propre initiative. Reste le point
  de fond : passé quelques jours, une date écoulée sous le titre
  « Prochaines rencontres » se lit comme un site laissé à l'abandon.
  La note « Les prochaines dates seront annoncées ici », juste en dessous,
  limite les dégâts. Si ça dure, lui proposer de renommer la section
  (« Rencontres », « Où me rencontrer ») plutôt que de vider le bloc.
- **Le Coffret du Chêne** : Hélène envoie les photos (annoncé le
  12 décembre). Il reste à dire **s'il est en vente et à quel prix** : la
  page l'annonce à 50 exemplaires numérotés, sans bouton d'achat.
- **Pages anglaises** : le cahier ne donne que les textes français. Les
  pages EN gardent les anciens, donc **le site est désaccordé entre les
  deux langues** — sept pages d'écart maintenant, plus trois.
  Je traduis au fil, ou après le jury ?
- **L'Espace presse** est une page nouvelle : relis-la avant publication.
- **La durée du format crèche** : rien n'est annoncé tant que tu n'as pas
  fixé le cycle court.
- Dates de parution, destination des albums de Roeser, matériaux et dorure
  du coffret, droits des médias : non publiés tant que non confirmés.
