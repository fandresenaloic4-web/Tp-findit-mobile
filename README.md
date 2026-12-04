# Tp-findit-mobile

Application mobile FindIt (Ionic Vue + TypeScript + Firebase).

## Développement

```bash
npm install
cp .env.example .env   # puis renseigner les valeurs Firebase
npm run dev
```

> Vite 8 nécessite Node.js 20 ou plus récent (`npm run build` échoue avec Node 18).

## Vérification

```bash
npm run type-check
npm run build
npm run format:check
```

## Conventions de code

Le code suit les conventions des documentations officielles : `<script setup lang="ts">`, API Ionic 8
(`label` / `label-placement`), navigation avec `useIonRouter()`, SDK Firebase modulaire et imports
avec l’alias `@`.

- `npm run format` applique Prettier (2 espaces, guillemets simples, point-virgule) à `src/` et `scripts/`.
- `src/utils/date.ts` centralise les dates locales (évite les décalages UTC à Madagascar).
- `src/utils/constantes.ts` centralise les noms de collections et les limites de requêtes.
- `src/utils/notifications.ts` centralise les toasts d’erreur Ionic.
- `src/firebase/config/config.ts` valide les variables d’environnement au démarrage.
- La modification d’une publication est disponible sur `/publier/:id`.

## Firebase

Les règles Firestore et les index des requêtes de publications se trouvent à la racine :

- `firestore.rules` : publications, historique des statuts, profils, conversations ;
- `firestore.indexes.json` : index composites pour les filtres combinés ;
- `storage.rules` : photos des publications (5 Mo max, images uniquement, auteur uniquement) ;
- `firebase.json` : configuration de déploiement.

### Notifications de nouvelles publications

Les utilisateurs peuvent activer les notifications depuis leur profil. Les jetons des appareils
sont enregistrés dans `notificationDevices`; une Cloud Function envoie une notification à tous les
appareils enregistrés sauf celui de l'auteur de la publication.
Lorsque l'application est ouverte et que l'utilisateur est connecté, les nouvelles publications
sont également observées directement par Firestore et affichées dans un toast; le fil se met à jour
en temps réel. Un geste de tirage vers le bas permet aussi de recharger manuellement la liste.
Les nouveaux messages déclenchent également une notification pour les autres participants à la
conversation, avec un lien direct vers le fil. Les messages déjà présents ne sont pas réaffichés
comme notifications à chaque reconnexion ou actualisation.
Avant le déploiement :

- **Web** : dans les paramètres Firebase, créez/ouvrez la configuration Web Push et ajoutez sa clé
  publique VAPID dans `VITE_FIREBASE_VAPID_KEY` de `.env`. Le navigateur doit être servi en HTTPS,
  ou depuis localhost.
- **Android** : enregistrez l’application Android dont l’identifiant est `com.tedavit.app` dans
  Firebase, puis placez le fichier `google-services.json` correspondant dans `android/app/`.
  L'application vérifie cette configuration avant de demander l'autorisation push, afin d'éviter
  un arrêt si Firebase Android n'est pas initialisé.
- Le canal Android des nouvelles publications affiche les notifications sur l'écran verrouillé
  et utilise son/ vibration par défaut. Après toute modification du canal, réinstallez l'APK;
  Android conserve les réglages des canaux déjà créés.
- Dans Firebase, activez Cloud Messaging et vérifiez que le projet autorise Cloud Functions
  (runtime Node.js 22; le déploiement des Functions peut nécessiter le forfait Blaze).

Déployez les règles Firestore et la Cloud Function avec un compte Firebase autorisé :

```bash
npm run deploy:notifications
```

Pour recevoir les notifications système lorsque l’application est en arrière-plan, l'utilisateur
doit avoir activé les notifications sur son appareil et la Cloud Function doit être déployée.
Le service web `firebase-messaging-sw.js` est généré par Vite à la racine du site.

Pour déployer **uniquement les règles** avec le compte de service (`serviceAccount.json`) :

```bash
nvm use 24
npm run deploy:regles
```

Cette commande suffit à rendre les catégories et villes visibles dans l’application. Pour déployer aussi les index composites et les règles Storage, il faut un compte avec plus de droits (CLI Firebase connectée) :

```bash
nvm use 24
firebase login
npm run deploy:firebase
```

⚠️ Si les listes de catégories/villes restent vides alors que les documents existent dans Firestore, c’est que `firestore.rules` n’est pas déployée : la lecture côté client est alors refusée (`403 Missing or insufficient permissions`).

### Photos

Les photos des publications et des messages sont redimensionnées et compressées en JPEG avec `src/services/photoService.ts`, puis enregistrées en Base64 dans Firestore. Les publications acceptent jusqu’à cinq photos (750 Ko au total) et les messages une photo chacun. Cette méthode ne nécessite pas de bucket Firebase Storage ni de compte Blaze.

`src/services/storageService.ts` contient encore des utilitaires pour un éventuel stockage externe, mais il n’est pas utilisé pour les photos des publications ou des messages.

## Données de test (Madagascar)

Les données sont codées dans `donnees-test/categories.json` et `donnees-test/villes.json` (tableaux d’objets `{ id, libelle }`). Modifier ces fichiers permet d’ajouter, renommer ou supprimer des valeurs avant import.

Un script remplit les collections Firestore `categories` et `villes` avec ces données :

```bash
npm run seed -- --dry-run   # aperçu sans écrire dans Firestore
npm run seed                # écriture dans Firestore
```

Avant l’écriture, récupère une clé de service :

1. Firebase Console → **Paramètres du projet** → **Comptes de service**.
2. **Générer une nouvelle clé privée** et enregistre le fichier sous `serviceAccount.json` à la racine du projet.
3. Ce fichier est ignoré par Git.

Si le fichier est ailleurs :

```bash
FIREBASE_SERVICE_ACCOUNT=/chemin/vers/ma-cle.json npm run seed
```

Le projet ciblé est lu depuis `VITE_FIREBASE_PROJECT_ID` dans `.env` (`findit-54810`). Pour en cibler un autre :

```bash
FIREBASE_PROJECT_ID=mon-autre-projet npm run seed
```

Les IDs des documents sont stables (slug du libellé) : relancer le script met à jour les documents existants sans créer de doublons. Recharge l’application après le remplissage.
