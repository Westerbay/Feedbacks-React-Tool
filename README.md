# React Feedback

Ajoutez un mode de commentaire à une application React. Le testeur désigne un élément, écrit un retour et peut relire les commentaires attachés à cette zone. L’application décide quand afficher le widget, comment enregistrer les retours et lesquels lui fournir.

## Installation locale

Depuis ce dépôt, avec Node.js 24 et npm :

```sh
npm ci
npm pack
```

Dans le projet consommateur, installez l’archive créée à la racine de ce dépôt.

```sh
npm install /chemin/vers/westerbay-react-feedback-0.1.0.tgz
```

Le package ESM fournit le composant, les types TypeScript et la feuille de style. Il utilise la version de React et de React DOM du projet hôte (18 ou 19).

## Intégration

Montez le composant une fois à la racine et importez la feuille de style. Cet exemple conserve les retours en mémoire pour la durée de la session.

```tsx
'use client'

import { useState } from 'react'
import { FeedbackWidget, type Feedback } from '@westerbay/react-feedback'
import '@westerbay/react-feedback/style.css'

export function PreviewFeedback({ enabled, pageKey }: { enabled: boolean; pageKey?: string }) {
  const [feedbacks, setFeedbacks] = useState<Feedback[]>([])

  return (
    <FeedbackWidget
      enabled={enabled}
      pageKey={pageKey}
      feedbacks={feedbacks}
      onSubmit={({ message, pageKey, target }) => {
        const feedback = { id: crypto.randomUUID(), message, pageKey, target }
        setFeedbacks((current) => [...current, feedback])
      }}
    />
  )
}
```

- **`enabled`** détermine la visibilité. Passez le booléen de votre configuration d’environnement, par exemple `import.meta.env.DEV` dans une application Vite. Désactiver le widget retire la bulle et ses abonnements.
- **`feedbacks`** contient les retours à afficher. Fournissez une nouvelle liste lors d’un ajout, d’une modification ou d’une suppression. Plusieurs retours sur le même élément partagent un repère.
- **`onSubmit(draft)`** reçoit `message`, `pageKey`, `target` et `bounds`. Le rectangle est capturé au moment du choix, en pixels CSS par rapport au viewport. Le callback peut renvoyer une promesse. Le widget attend sa résolution et garde le brouillon en cas de rejet. Si votre envoi utilise `fetch`, vérifiez `response.ok` et levez une erreur lorsque le serveur refuse le retour.
- **`pageKey`** prend par défaut la valeur de `location.pathname`. Si votre routeur change de vue sans démonter le widget, passez-lui une clé issue de ce routeur. Changer de clé ferme la session précédente. Les commentaires de chaque vue restent dans les données de l’hôte.

### Avec un backend

Chargez les commentaires depuis votre API et passez-les via `feedbacks`. Dans `onSubmit`, renvoyez ou attendez la promesse de création côté serveur. Ajoutez ensuite le commentaire renvoyé par l’API, avec son identifiant, à la liste ou rechargez la requête qui alimente `feedbacks`. Le repère apparaît à la mise à jour de cette prop. Les appels réseau et la persistance sont gérés par l’application hôte.

Pour activer **Modifier** ou **Supprimer**, fournissez `onEdit(id, message)` ou `onDelete(id)`. Le widget attend le callback et conserve le brouillon ou la confirmation si la promesse échoue. La modification ou la suppression s’affiche quand votre application met à jour `feedbacks`. Passez `canEdit(feedback)` et `canDelete(feedback)` pour choisir quels commentaires proposent chaque action. Sans prédicat, l’action est proposée pour tout commentaire dès que son callback est fourni. Votre backend vérifie les droits à chaque requête.

### Joindre une capture automatique

Passez `captureScreenshot` au widget pour capturer la zone dès la sélection. Le widget cadre l’élément en bleu dans l’image et transmet un `Blob` PNG comme deuxième argument de `onSubmit(draft, screenshot?)`. Le JSON de `draft` garde le même format. Votre application peut joindre le fichier à une `FormData` ou le téléverser séparément.

La capture prend le parent de l’élément par défaut. Les parties transparentes du PNG laissent apparaître le fond CSS des conteneurs qui entourent la zone, y compris les dégradés et les images de fond. Sur une même section, une couche `fixed` suit la fenêtre et une couche `scroll` suit la section. Les images hébergées sur un autre domaine doivent autoriser leur lecture via CORS. Placez `data-feedback-capture` sur un conteneur pour choisir la zone de contexte. Pour un conteneur aussi grand que la page, le widget essaie de capturer l’élément seul. Les champs de formulaire et les zones marquées `data-feedback-redact` sont masqués dans l’image. Pour un contexte qui contient un média privé (canvas, vidéo ou iframe), le widget essaie de capturer uniquement la cible. Une zone de capture située dans un champ ou une zone éditable est écartée. Si la capture échoue ou dépasse son délai, le widget soumet le commentaire seul.

Pour limiter les captures aux zones choisies par votre application, passez `captureScreenshot screenshotScope="marked"` et marquez ces zones avec `data-feedback-capture`. Par exemple, marquez le `<thead>` pour joindre une image des en-têtes et permettre les commentaires texte sur les cellules du corps. Ce mode ignore les images de fond des ancêtres extérieurs à la zone. Une cible située dans un champ privé ou dans une zone `data-feedback-redact` reste annotable avec un commentaire seul.

![Capture des trois en-têtes du tableau, avec Quantité encadré en bleu](docs/images/capture-entetes.png)

## Cibler une zone durable

```tsx
<button data-feedback-id="checkout.pay" onClick={pay}>
  Payer
</button>
```

En mode feedback, le clic sur une icône à l’intérieur de ce bouton sélectionne le bouton sans lancer `pay`. Utilisez une clé unique sur la page, stable entre deux rendus. Pour une ligne de liste, composez-la avec l’identifiant métier de la ligne. Le widget peut aussi retrouver une cible par son `id` HTML unique ou, en dernier recours, par sa position dans le DOM. Réordonner des éléments frères identiques peut rendre ce dernier repère imprécis.

Dans un tableau placé dans un conteneur défilant et focusable, la sélection distingue les en-têtes, les cellules et leurs contrôles. Un clic sur le texte d’une cellule cible cette cellule. Un clic sur l’icône d’un bouton dans la cellule cible le bouton. Pour suivre une cellule après un tri, placez sa propre clé stable sur le `<td>` ou le contrôle visé.

Ouvrez la bulle pour choisir une zone à la souris ou au toucher. Au clavier, utilisez ↑ et ↓ dans la surface de sélection, Entrée pour choisir, Tab pour rejoindre les repères et Échap pour fermer. Dans le champ de commentaire, Entrée envoie et Maj+Entrée insère un retour à la ligne. Pour afficher une confirmation, ajoutez-la dans votre callback `onSubmit`.

Les repères suivent les éléments visibles de la page. La V1 couvre le DOM du document principal et les superpositions CSS ordinaires. Les dialogues modaux natifs, le plein écran et le contenu interne des iframes et des Shadow Roots sont hors de ce périmètre.

## Démo interactive

[Ouvrir la démo GitHub Pages](https://westerbay.github.io/Feedbacks-React-Tool/)

Cliquez sur **Sélectionner un élément** pour annoter la visionneuse, le formulaire de test ou sa fenêtre de récapitulatif. **Vos retours** affiche le message, la cible, les coordonnées et le PNG disponible. Rouvrez le repère pour modifier ou supprimer un commentaire. La section **Intégration React** explique comment brancher le widget. Cette démo conserve les données en mémoire jusqu’au rechargement.

Pour prévisualiser le build public en local, lancez `npm run demo:build` puis `npm run demo:preview`. Le site est servi sous `/Feedbacks-React-Tool/`. Pour vérifier les parcours de cette démo après le build, installez Chromium avec `npx playwright install chromium` puis lancez `npm run test:demo`.

GitHub Actions construit et teste la démo sur les PR vers `main`. Une mise à jour de `main` publie le build après ces vérifications.

## Recette du paquet

```sh
npm ci
npm run demo
```

Ouvrez l’adresse locale affichée par la démo. Activez le feedback, choisissez « Payer » et envoyez un commentaire. Vérifiez le bouton encadré dans **Captures reçues**, sous les commandes de recette. Le compteur de paiements reste à zéro pendant la sélection. Rouvrez le repère, quittez avec Échap, puis cliquez normalement sur le bouton. La démo utilise des données en mémoire. Arrêtez-la avec Ctrl+C.

```sh
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:packed
```

GitHub Actions vérifie l’archive installée dans une app indépendante avec React 18 et 19. Les contrôles locaux utilisent les mêmes scripts. La licence du package est MIT.
