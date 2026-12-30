# Page, fenêtre ou dialogue ?

Trois formes, une seule question : qu'est-ce que l'utilisateur est venu faire ?

| Forme | Quand | Comportement | Composant |
|---|---|---|---|
| **Page** | On y reste, ou la tâche a plusieurs étapes | Adresse propre, flèche ← ou Retour | vue + `TaskPage` pour une tâche |
| **Fenêtre** | Une seule action, ou un coup d'œil, puis on reprend où on était | Mobile : monte du bas, se tire vers le bas. PC : au centre, ou à droite si la page doit rester visible. Croix × | `AppSheet` |
| **Dialogue** | L'appli a besoin d'une réponse avant de continuer | Petit, au centre partout, ne se tire pas. Le fond et Retour valent toujours le choix sans conséquence | `AppDialog` |

Un champ seul (renommer un symptôme) se modifie sur place. Un choix de date ou d'heure s'ouvre à côté du champ.

## Inventaire

| Écran | Avant | Maintenant | Pourquoi |
|---|---|---|---|
| Stats, Liste, Catalogue, Réglages, Profil | pages | pages | on y reste |
| Ajouter ou modifier une crise | fenêtre plein écran | **page** `/crise` | huit étapes |
| Crises en double | fenêtre plein écran | **page** `/doublons` | choisir, comparer, passer à la suivante |
| Fusionner des doublons du catalogue | n'existait pas | **page** `/fusion` | choisir, comparer, passer au suivant |
| Bilan pour le médecin | n'existait pas | **page** `/bilan`, puis `/bilan?vue=medecin` | choisir, puis montrer ou envoyer |
| Ajouter un médicament | fenêtre, puis une seconde par-dessus | une seule fenêtre | choisir un nom, vérifier l'essentiel |
| Modifier un médicament | formulaire dans la liste, puis fenêtre | **page** `/medicament` : l'essentiel en haut, le reste dans des sections à ouvrir | trop de champs pour une fenêtre ; pas d'étapes, car on vient changer une seule chose |
| Nouveau médicament pendant la saisie | ajout direct, nom seul | **fenêtre** par-dessus la saisie : nom, type, prises, délai | la crise d'abord ; le reste est déjà rempli ou se note plus tard |
| Filtrer la liste | fenêtre | fenêtre, à droite sur PC | une action ; la liste reste derrière |
| Fin de crise | fenêtre | fenêtre | une action |
| Noter un moment d'une crise longue | n'existait pas | **fenêtre**, depuis le bandeau | une action, en pleine crise |
| Détail d'un graphique, traitement de fond | fenêtre centrée | fenêtre qui monte du bas | un coup d'œil |
| Fiche d'un médicament | petit dialogue | fenêtre | un coup d'œil, rien à répondre |
| Déconnexion, import, suppression du compte, saisie non enregistrée, reprise de saisie | dialogues | dialogues | une réponse est nécessaire |

## Informations officielles des médicaments

- `src/data/defaultMedications.ts` ne contient que ce que dit la source liée. Une valeur absente de la source reste vide.
- Elles remplissent une fiche neuve. Dans une fiche existante, seulement les champs vides, et seulement à la demande (`src/lib/medocReference.ts`).
- Si le nom annonce une autre dose que la source, prises et délai ne sont pas proposés.

## Messages

- Un message (`toastStore.add`) confirme ce que l'utilisateur vient de faire. Un seul à la fois, avec « Annuler » dès que c'est possible.
- `removed` pour une suppression réussie, `danger` pour une vraie erreur seulement : elle reste jusqu'à ce qu'on la ferme.
- Une erreur de champ s'affiche sous le champ. Une panne durable va dans un bandeau. Une crise venue d'ailleurs va dans la pastille de Liste.

## Règles techniques

- Jamais deux fenêtres superposées : une seconde vue se met dans la même fenêtre (`back`). Un dialogue peut passer par-dessus.
- Toute fenêtre passe par `useOverlay` (via `AppSheet` ou `AppDialog`).
- Pour changer de page depuis une fenêtre qui se ferme : `await overlaysSettled()` avant `router.push`.
- Pas d'avis ni de message de synchronisation sur une page de tâche.
- Les identifiants vont dans la recherche (`/crise?id=…`), que la mesure d'audience n'envoie pas.
