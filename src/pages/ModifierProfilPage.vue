<template>
  <ion-page>
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start"><ion-back-button default-href="/profil" /></ion-buttons>
        <ion-title>Modifier mon profil</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <actualiser-contenu :actualiser="actualiser" />
      <div v-if="chargement" class="ion-text-center">
        <ion-spinner name="dots" />
      </div>

      <form v-else class="formulaire" @submit.prevent="enregistrer">
        <div class="photo">
          <ion-avatar>
            <img v-if="photoAffichee" :src="photoAffichee" alt="Aperçu de la photo de profil" />
            <span v-else class="photo__initiales">{{ initiales }}</span>
          </ion-avatar>

          <input
            ref="inputPhoto"
            class="photo__input"
            type="file"
            accept="image/*"
            @change="surChangementPhoto"
          />
          <ion-button type="button" fill="outline" @click="ouvrirSelecteurPhoto">
            Changer la photo
          </ion-button>
          <ion-note v-if="compressionEnCours" class="photo__note">
            Compression de la photo en cours…
          </ion-note>
          <ion-note v-else-if="nomNouvellePhoto" color="success" class="photo__note">
            {{ nomNouvellePhoto }} — photo compressée
          </ion-note>
          <ion-note v-if="erreurPhoto" color="danger" class="photo__note">
            {{ erreurPhoto }}
          </ion-note>
        </div>

        <ion-item>
          <ion-input
            v-model="nom"
            type="text"
            label="Nom"
            label-placement="stacked"
            autocomplete="name"
            placeholder="Votre nom"
          />
        </ion-item>
        <ion-text v-if="erreurs.nom" color="danger">
          <p class="erreur">{{ erreurs.nom }}</p>
        </ion-text>

        <ion-item>
          <ion-input
            :value="email"
            type="email"
            label="Adresse e-mail"
            label-placement="stacked"
            readonly
          />
        </ion-item>
        <ion-note class="note">
          L'adresse e-mail associée au compte ne peut pas être modifiée.
        </ion-note>

        <ion-item>
          <ion-input
            v-model="telephone"
            type="tel"
            label="Numéro de téléphone"
            label-placement="stacked"
            autocomplete="tel"
            placeholder="0612345678"
          />
        </ion-item>
        <ion-text v-if="erreurs.telephone" color="danger">
          <p class="erreur">{{ erreurs.telephone }}</p>
        </ion-text>

        <ion-button
          type="submit"
          expand="block"
          class="ion-margin-top"
          :disabled="enCours || compressionEnCours"
        >
          <ion-spinner v-if="enCours" slot="start" name="dots" />
          {{ enCours ? 'Enregistrement…' : 'Enregistrer les modifications' }}
        </ion-button>
      </form>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import {
  IonAvatar,
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonInput,
  IonItem,
  IonNote,
  IonPage,
  IonSpinner,
  IonText,
  IonTitle,
  IonToolbar,
  onIonViewWillEnter,
  useIonRouter,
} from '@ionic/vue';

import { useAuth } from '@/composables/useAuth';
import ActualiserContenu from '@/components/ActualiserContenu.vue';
import type { ModificationsUtilisateur } from '@/models/utilisateur.model';
import { preparerPhotoProfil, supprimerAnciennePhotoProfil } from '@/services/utilisateurService';
import { validerPhoto } from '@/services/storageService';
import { validerNom, validerTelephone, type ErreursFormulaire } from '@/utils/validation';
import { afficherToastErreur, afficherToastSucces } from '@/utils/notifications';

const ionRouter = useIonRouter();
const { user, profile, chargerProfil, mettreAJourProfil } = useAuth();

const nom = ref('');
const email = ref('');
const telephone = ref('');
const erreurs = ref<ErreursFormulaire>({});

const inputPhoto = ref<HTMLInputElement | null>(null);
const nouvellePhoto = ref<string | null>(null);
const nomNouvellePhoto = ref('');
const erreurPhoto = ref('');

const chargement = ref(true);
const enCours = ref(false);
const compressionEnCours = ref(false);
let numeroSelectionPhoto = 0;

const photoAffichee = computed(() => nouvellePhoto.value || profile.value?.photoUrl || '');
const initiales = computed(() => {
  const source = nom.value || profile.value?.nom || user.value?.email || '?';
  return source.trim().charAt(0).toUpperCase();
});

const ouvrirSelecteurPhoto = () => {
  inputPhoto.value?.click();
};

async function actualiser(): Promise<void> {
  if (!user.value) return;
  try {
    await chargerProfil(user.value.uid);
  } catch (e) {
    console.error(e);
    await afficherToastErreur('Impossible d’actualiser le profil.');
  }
}

/** Valide, compresse et prépare l'aperçu Base64 dès la sélection. */
const surChangementPhoto = async (event: Event): Promise<void> => {
  const input = event.target as HTMLInputElement;
  const fichier = input.files?.[0] ?? null;
  const selection = ++numeroSelectionPhoto;

  // Permet de resélectionner le même fichier après une erreur.
  input.value = '';
  nouvellePhoto.value = null;
  nomNouvellePhoto.value = '';
  erreurPhoto.value = '';
  compressionEnCours.value = false;

  if (!fichier) return;

  const erreur = validerPhoto(fichier);
  if (erreur) {
    erreurPhoto.value = erreur;
    return;
  }

  compressionEnCours.value = true;
  try {
    const photoBase64 = await preparerPhotoProfil(fichier);
    if (selection !== numeroSelectionPhoto) return;
    nouvellePhoto.value = photoBase64;
    nomNouvellePhoto.value = fichier.name;
  } catch (e) {
    if (selection !== numeroSelectionPhoto) return;
    erreurPhoto.value =
      e instanceof Error ? e.message : 'Impossible de traiter la photo sélectionnée.';
  } finally {
    if (selection === numeroSelectionPhoto) compressionEnCours.value = false;
  }
};

onIonViewWillEnter(async () => {
  numeroSelectionPhoto += 1;
  chargement.value = true;
  erreurs.value = {};
  nouvellePhoto.value = null;
  nomNouvellePhoto.value = '';
  erreurPhoto.value = '';
  compressionEnCours.value = false;

  if (!user.value) {
    chargement.value = false;
    ionRouter.replace('/connexion');
    return;
  }

  try {
    await chargerProfil(user.value.uid);
    nom.value = profile.value?.nom ?? '';
    email.value = profile.value?.email ?? user.value.email ?? '';
    telephone.value = profile.value?.telephone ?? '';
  } catch (e) {
    console.error(e);
    await afficherToastErreur('Impossible de charger le profil.');
  } finally {
    chargement.value = false;
  }
});

const enregistrer = async (): Promise<void> => {
  const erreurNom = validerNom(nom.value);
  const erreurTelephone = validerTelephone(telephone.value);
  const nouvellesErreurs: ErreursFormulaire = {};

  if (erreurNom) nouvellesErreurs.nom = erreurNom;
  if (erreurTelephone) nouvellesErreurs.telephone = erreurTelephone;

  erreurs.value = nouvellesErreurs;
  if (Object.keys(erreurs.value).length > 0 || !user.value || enCours.value) return;
  if (compressionEnCours.value) return;

  enCours.value = true;
  try {
    const anciennePhotoUrl = profile.value?.photoUrl ?? '';
    const changements: ModificationsUtilisateur = {
      nom: nom.value.trim(),
      telephone: telephone.value.trim(),
    };

    if (nouvellePhoto.value) changements.photoUrl = nouvellePhoto.value;

    await mettreAJourProfil(user.value.uid, changements);
    if (changements.photoUrl && anciennePhotoUrl !== changements.photoUrl) {
      await supprimerAnciennePhotoProfil(anciennePhotoUrl);
    }
    await afficherToastSucces('Profil mis à jour.');
    ionRouter.replace('/profil');
  } catch (e) {
    console.error(e);
    await afficherToastErreur('Impossible d’enregistrer le profil.');
  } finally {
    enCours.value = false;
  }
};
</script>

<style scoped>
.formulaire {
  max-width: 480px;
  margin: 0 auto;
}

.photo {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
  margin-bottom: 1.5rem;
}

ion-avatar {
  width: 96px;
  height: 96px;
  border: 2px solid var(--ion-color-primary);
}

.photo__initiales {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  background: var(--ion-color-light);
  color: var(--ion-color-primary);
  font-size: 2.5rem;
  font-weight: bold;
}

.photo__input {
  display: none;
}

.photo__note {
  text-align: center;
}

.erreur {
  margin: 0.25rem 0 0.75rem;
  font-size: 0.85rem;
}

.note {
  display: block;
  margin: 0.25rem 0 1rem;
  font-size: 0.8rem;
}
</style>
