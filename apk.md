L'APK est généré ici :

``` text
android/app/build/outputs/apk/debug/app-debug.apk
```

Vérifie sa présence :

**miditra ao @ dossier android**

``` bash
ls -lh app/build/outputs/apk/debug/app-debug.apk
```

## 9. Activer le débogage USB sur le téléphone Realme

Sur le téléphone :

1.  Ouvre **Paramètres \> À propos de l'appareil**.
2.  Ouvre la rubrique **Version** ou les informations de version.
3.  Repère **Numéro de build** (le libellé peut varier selon la version
    Realme UI).
4.  Appuie 7 fois sur le numéro de build.
5.  Saisis le code PIN si demandé.
6.  Retourne dans les paramètres et ouvre **Options pour les
    développeurs** (souvent dans Paramètres supplémentaires).
7.  Active **Débogage USB**.
8.  Branche le téléphone avec un câble USB qui prend en charge les
    données.
9.  Choisis **Transfert de fichiers** si le menu USB apparaît.
10. Déverrouille l'écran et accepte la fenêtre **Autoriser le débogage
    USB ?** si elle apparaît.

Le mode « Transfert de fichiers » seul ne remplace pas l'activation du
débogage USB.


## 10. Installer ADB sur Ubuntu et corriger les permissions USB

Installer ADB :

``` bash
sudo apt update
sudo apt install adb android-sdk-platform-tools-common -y
```

Ajouter l'utilisateur au groupe `plugdev` :

``` bash
sudo usermod -aG plugdev "$USER"
```

Recharger les règles udev :

``` bash
sudo udevadm control --reload-rules
sudo udevadm trigger
```

Débranche puis rebranche le téléphone. Si le groupe `plugdev` n'est pas
encore pris en compte, déconnecte-toi de ta session Ubuntu puis
reconnecte-toi.

Vérifie les groupes :

``` bash
groups
```

Vérifie ADB :

``` bash
adb version
```

Redémarre le serveur ADB :

``` bash
adb kill-server
adb start-server
adb devices
```

Le résultat attendu ressemble à :

``` text
List of devices attached
QKSCQW7DIZHITKGI    device
```

Interprétation : - `device` : téléphone reconnu et autorisé. -
`unauthorized` : regarde l'écran du téléphone et accepte l'autorisation
USB. - `no permissions` : vérifie les règles udev et le groupe
`plugdev`, puis reconnecte le téléphone. - Liste vide : vérifie le câble
USB, le port, le mode USB et le débogage USB.

------------------------------------------------------------------------

## 11. Installer l'APK sur le téléphone

Avec le téléphone connecté et reconnu (`adb devices` affiche `device`),
depuis n'importe quel dossier :

``` bash
adb install -r ~/L3/MrRojo/Tp-findit-mobile/android/app/build/outputs/apk/debug/app-debug.apk
```

Le résultat attendu :

``` text
Performing Streamed Install
Success
```

`-r` permet de réinstaller l'application en conservant ses données
lorsque la signature et l'identifiant de l'application sont compatibles.


**puis verifier votre telephone il  l 'applcation devrais etre la**


## 15. Commandes complètes à copier pour les prochaines compilations

Une fois la configuration initiale terminée, voici la séquence
habituelle pour les recompilation apres modications :

``` bash
cd ~/L3/MrRojo/Tp-findit-mobile
npm run build
npx cap sync android
cd android
./gradlew assembleDebug
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

Cette séquence compile le site, synchronise le projet Android, construit
l'APK debug et l'installe sur le téléphone connecté et autorisé.
