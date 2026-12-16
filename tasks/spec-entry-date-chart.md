# Spec : qualité des leads par date d'entrée (page d'accueil)

Validée le 16/12/2026 sur une démo avec des chiffres réels.

## Objectif

Le client voit aujourd'hui chaque étape à la date où elle arrive. Un lead entré en novembre et qualifié en décembre compte donc dans les qualifiés de décembre.

Il veut aussi l'autre lecture : rattacher chaque lead à son mois d'entrée, pour juger la qualité des leads envoyés sur une période, et non la vitesse de qualification.

On ajoute un bloc sur la page d'accueil, sous « Coûts » : « Qualité des leads par date d'entrée ».

## Comportement

**Filtres, en haut à droite du bloc et indépendants de la période du haut de page :**
1. **Type :** Leads qualifiés, Deals qualifiés ou Deals won.
2. **Regrouper par :** Jour, Semaine (du lundi au dimanche), Mois ou Année.
3. **Du / Au :** jours de Paris, bornes incluses. Par défaut, du 1er du mois il y a 5 mois jusqu'à aujourd'hui (6 mois).

**Graphe en barres, une barre par période :**
- **Barre pleine :** leads entrés dans la période (`lead_created`) qui ont atteint le type choisi, à n'importe quelle date.
- **Barre vide grise :** comptage actuel du type choisi dans la période, à la date de l'événement. Ce sont les mêmes règles que les cartes du haut. Une case « Comparer avec le comptage actuel », cochée par défaut, l'affiche ou la masque.
- **Infobulle :** la période en clair, les deux nombres, les leads entrés et le taux (barre pleine / leads entrés).

**Cartes au-dessus du graphe, sur toute la plage choisie :** leads entrés, « <type> parmi eux », taux, comptage actuel.

**Définitions, identiques à la page d'accueil :**

| Type | Par date d'entrée | Comptage actuel |
|---|---|---|
| Lead qualifié | Dernier statut Setting « Lead qualifié » | Daté de la première qualification (`currentSettingStatuses`) |
| Deal qualifié | Au moins un événement Closing Deal Qualifié ou Deal Won | Leads distincts avec un tel événement dans la période |
| Deal won | Au moins un événement Closing Deal Won | Idem avec Deal Won |

- **Date d'entrée :** jour de Paris du `lead_created`, un seul par `lead_id`.
- **Statuts sans `lead_created` :** ils n'ont pas de date d'entrée et sont exclus des barres pleines.

## Hors périmètre

Filtre par campagne, coût par lead qualifié par date d'entrée, marquage des périodes encore ouvertes (écarté à la validation).

## Limites connues des données

- **Import du 02/09/2026 :** des leads de formulaires Meta ont été insérés en lot ce jour-là. Ils sont datés de l'heure d'import, pas du jour du formulaire.
- **Panne n8n du 01 au 03/12/2026 :** les opt-ins rejoués sont datés de l'heure du rejeu.

Ces deux écarts touchent déjà la carte « Leads ».

## Code

- `lib/entry-cohort.js` : calcul pur, sans React, testé par `lib/entry-cohort.test.js`.
- `app/dashboard/[client]/EntryCohortChart.js` : le bloc (filtres, cartes, graphe Recharts), dans le style sombre de la page.
- `app/dashboard/[client]/OverviewContent.js` : affiche le bloc sous « Coûts ».

## Commandes

- Tests : `node --test lib/*.test.js`
- Build : `npm run build`

## Critères de réussite

- Sur une même plage, le comptage actuel est égal à la carte correspondante du haut de page (Leads qualifiés, Deals qualifiés, Deals won).
- Les leads entrés sont égaux à la carte « Leads ».
- Sur les données réelles d'un mois complet, les chiffres sont identiques à ceux de la démo validée.
- Les 4 granularités et les 3 types fonctionnent. Une date de début après la date de fin affiche une erreur au lieu du graphe.
- Tous les tests passent et le build réussit.

## Limites de travail

- **Toujours :** tests avant l'interface, mêmes définitions que `lib/lead-events.js`.
- **Demander avant :** changement de schéma, nouvelle dépendance.
- **Jamais :** commit ou push sans demande.
