# (c) Plan de l'application

## 1. Pile technique, en cinq lignes

1. HTML, CSS et JavaScript en modules natifs, sans cadre applicatif ni étape de compilation : rien à mettre à jour, tout se lit.
2. Contenu en fichiers JSON séparés du code, contrôlés par un schéma avant chaque mise en ligne.
3. Progression et copies dans IndexedDB, sur l'appareil, avec export et import en un fichier.
4. Un service worker pour le hors-ligne ; Vercel sert les fichiers tels quels ; Capacitor pourra les emballer plus tard.
5. Tests avec les outils de Node et Playwright : seules dépendances, jamais embarquées dans l'application.

**Limite connue sur iPhone** : Safari peut effacer les données d'un site peu visité. Il faut donc installer l'application sur l'écran d'accueil. Elle
demandera un stockage durable et rappellera d'exporter chaque semaine.

## 2. Format du contenu

```
contenu/
  sources.json            une entrée par source : référence, niveau (1 à 4), lien, date de consultation
  jury/                   critères d'évaluation, avec session et page du rapport
  sante/                  notions, auteurs, exemples, dates, sujets, duels (et périodisations en histoire)
  etat/ france/ pacifique/ ameriques/ campagne/
schemas/                  un schéma par type
```

Règles appliquées automatiquement :

- pas de contenu sans source ni statut ;
- « vérifié » est refusé si la source n'a pas de date de consultation, ou si elle est de niveau 4 ;
- chaque point attendu porte une explication, avec son propre statut ;
- un sujet est soit `tombé` (avec session et épreuve), soit `proposé` ; l'écran l'affiche ;
- `sources/` ne peut être ni validé dans Git, ni mis en ligne : un test le contrôle.

## 3. Modules et écrans

| Module | Ce que l'on fait |
|---|---|
| **Composition** | Sujet → analyse des termes → problématique → plan → exemples situés par échelle → croquis prévus → chronomètre → grille du jury → bouton « Copier pour correction » |
| **Mémoire** | On écrit ou on se remémore, puis la réponse s'affiche et l'on s'évalue. Intervalles repris de HistoriAxe (1, 3, 7, 14, 30 jours), resserrés pour que chaque carte revienne dans les dix jours avant l'écrit |
| **Duel d'auteurs** | Sujet, choix de deux auteurs en tension, justification écrite. Pas de bonne réponse unique : des paires défendables et leurs arguments |
| **Dossier** | Quatre questions, **dont la question graphique 2027**. Présentation du corpus, confrontation, critique des documents |
| **Croquis** | Choisir les informations, les hiérarchiser, associer les figurés, organiser la légende, titrer. Le dessin se fait sur papier |
| **Histoire** | Chronologies à reconstruire, périodisations à justifier, historiographie |
| **Localisations** | Cartes muettes : France, Pacifique, Amériques, monde. Huit lieux par séance, correction en kilomètres, puis une phrase sur le choix du lieu |
| **Tableau de bord** | Couverture par question, points faibles, programme de 20, 45 ou 90 minutes, rétroplanning. Une question par semaine, que l'on peut changer ; elle passe devant dans le programme du jour |
| *Oraux* | Emplacement prévu dans le format, aucun écran |

Le texte copié pour la correction contient le sujet, le travail, le barème tiré des rapports et la consigne de ne rien inventer.

## 4. Calendrier : 56 jours jusqu'au 17 février

| Lot | Dates | Livré |
|---|---|---|
| **1** | 23 – 30 décembre | Composition et mémoire sur la **Santé**, import Anki, programme du jour simple |
| *Votre essai* | 31 décembre – 2 janvier | Vos retours sur iPhone |
| **2** | 3 – 9 janvier | Dossier avec question graphique, croquis ; contenu **État** et **Pacifique** |
| **3** | 10 – 17 janvier | Histoire : **Amériques** et **Campagne** |
| **4** | 18 – 24 janvier | **France**, localisations, tableau de bord complet |
| **Gel** | à partir du 25 janvier | Plus aucune nouveauté, seulement des corrections. Place aux copies en temps réel |

### Trois écarts proposés par rapport à la demande

1. **L'histoire avant les cartes muettes.** Elle vaut une épreuve entière et deux questions, dont une sans cadrage officiel.
2. **Un seul outil de croquis**, partagé entre composition et dossier, au lieu de deux.
3. **Gel au 25 janvier.** Après cette date, l'application prendrait du temps aux copies.

Le facteur limitant n'est pas le code, c'est la vérification du contenu. S'il faut couper, on réduit les localisations puis le tableau de bord, jamais la composition ni le dossier.

## 5. Contenu précis du lot 1 (Santé)

- Sujets : le seul réellement tombé (dossier 2024), traité avec le corrigé du jury ; six à huit sujets de composition **proposés**, signalés comme tels ; deux entièrement guidés.
- Environ 60 cartes, après fusion des doublons (Anki 36, HistoriAxe 49, ThesAgreg 18 notions et 7 auteurs). Les contenus non sourcés restent visibles comme « à vérifier » et peuvent être masqués.
- Environ 15 exemples situés, du quartier au monde, dont la moitié hors de France, tous sourcés.
- Quatre duels d'auteurs, par exemple approche écologique de la maladie contre approche sociale.
- Grille d'auto-évaluation : chaque critère renvoie à un rapport et à une page.

**Terminé veut dire** : contenu valide, tests réussis, parcours complet joué hors ligne à la taille d'un iPhone et d'un iPad. Je ne dispose pas d'un vrai iPhone :
l'essai sous Safari vous revient, avec une courte liste de points à contrôler.
