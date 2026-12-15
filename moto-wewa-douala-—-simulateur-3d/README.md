# Motoman Cameroun — Guide de Publication Android Gratuite (GitHub + Chrome)

Publiez **Motoman Cameroun** gratuitement pour tous les smartphones Android, sans compte développeur Google Play Store (0 FCFA) :

## Option 1 : Générer le fichier `.APK` automatiquement via GitHub
1. Créez un dépôt public gratuit sur [github.com](https://github.com) (ex: `motoman-cameroun`).
2. Envoyez tout ce projet sur la branche `main` :
   ```bash
   git init
   git add .
   git commit -m "Motoman Cameroun Android"
   git branch -M main
   git remote add origin https://github.com/VOTRE_COMPTE/motoman-cameroun.git
   git push -u origin main
   ```
3. GitHub Actions compile automatiquement le jeu Android et publie **`Motoman-Cameroun-Android.apk`** dans l'onglet **Releases** de votre dépôt (`https://github.com/VOTRE_COMPTE/motoman-cameroun/releases/latest`).
4. Partagez ce lien sur Chrome, WhatsApp ou publiez gratuitement l'APK sur **itch.io**, **APKPure**, **Uptodown** ou **Aptoide**.

## Option 2 : Jouer et installer directement depuis Google Chrome (GitHub Pages)
1. Dans votre dépôt GitHub, ouvrez **Settings → Pages** et choisissez **Source : GitHub Actions**.
2. Votre jeu est mis en ligne gratuitement à l'adresse `https://VOTRE_COMPTE.github.io/motoman-cameroun/`.
3. Tout joueur qui ouvre le lien sur **Chrome Android** peut toucher le bouton **Installer App Android** pour jouer en plein écran et hors-ligne.
