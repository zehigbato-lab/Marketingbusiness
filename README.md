# DIGITAL MARKET

Boutique de produits digitaux : Node.js + Express, base SQLite, paiement via CinetPay (Orange Money CI et Wave CI).

## Lancer en local
```
npm install
cp .env.example .env   # puis remplir le fichier
npm start              # http://localhost:3000  — admin : /admin.html
```

## Paiement
1. Créez un compte marchand sur CinetPay et obtenez `CINETPAY_API_KEY` et `CINETPAY_SITE_ID`.
2. Activez Orange Money et Wave dans votre espace.
3. `BASE_URL` doit être l’URL publique en HTTPS (le webhook `/api/webhook` doit être joignable par CinetPay).
Un paiement n’est jamais validé par le navigateur : le serveur interroge CinetPay (`/v2/payment/check`), contrôle le statut, le montant et la devise, puis seulement génère les liens et envoie l’e-mail.

## Déploiement
Hébergeur avec disque persistant et Node 18+ (VPS, Render, Railway, Fly.io). Définissez `DATA_DIR` sur le chemin du disque persistant (ex. `/var/data`) : base, images envoyées et fichiers privés y sont stockés. Sauvegardez-le. Placez le site derrière HTTPS.

## Avant la mise en ligne
- Remplacez les témoignages (`TESTI` dans `public/app.js`) par de vrais avis.
- Faites relire les conditions générales de vente.
- Faites un vrai paiement de test pour valider le circuit complet.


Note : tous les fichiers sont à la racine du dépôt (pas de sous-dossiers).
