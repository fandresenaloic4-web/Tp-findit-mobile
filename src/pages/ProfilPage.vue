<template>
  <ion-page>
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start"><ion-back-button default-href="/publications" /></ion-buttons>
        <ion-title>Mon profil</ion-title>
        <ion-buttons slot="end">
          <ion-button @click="naviguer('/profil/modifier')">Modifier</ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <div v-if="chargement" class="ion-text-center">
        <ion-spinner name="dots" />
      </div>

      <div v-else-if="!profile" class="ion-text-center profil__vide">
        <p>Aucun profil trouvé pour ce compte.</p>
        <ion-button @click="naviguer('/profil/modifier')">Créer mon profil</ion-button>
      </div>

      <div v-else class="profil">
        <div class="profil__avatar">
          <ion-avatar>
            <img v-if="profile.photoUrl" :src="profile.photoUrl" alt="Photo de profil" />
            <span v-else class="profil__initiales">{{ initiales }}</span>
          </ion-avatar>
        </div>

        <h1 class="profil__nom">{{ profile.nom || 'Utilisateur' }}</h1>
        <p class="profil__email">{{ profile.email || user?.email }}</p>

        <ion-list>
          <ion-item>
            <ion-label>
              <p class="profil__libelle">Nom</p>
              <strong>{{ profile.nom || 'Non renseigné' }}</strong>
            </ion-label>
          </ion-item>
          <ion-item>
            <ion-label>
              <p class="profil__libelle">Adresse e-mail</p>
              <strong>{{ profile.email || user?.email || 'Non renseignée' }}</strong>
            </ion-label>
          </ion-item>
          <ion-item>
            <ion-label>
              <p class="profil__libelle">Téléphone</p>
              <strong>{{ profile.telephone || 'Non renseigné' }}</strong>
            </ion-label>
          </ion-item>
          <ion-item>
            <ion-label>
              <p class="profil__libelle">Photo de profil</p>
              <strong>{{ profile.photoUrl ? 'Photo téléversée' : 'Aucune photo' }}</strong>
            </ion-label>
          </ion-item>
        </ion-list>

        <ion-button expand="block" class="ion-margin-top" @click="naviguer('/profil/modifier')">
          Modifier mon profil
        </ion-button>
        <ion-button expand="block" fill="outline" @click="naviguer('/mes-publications')">
          Mes publications
        </ion-button>
      </div>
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
  IonItem,
  IonLabel,
  IonList,
  IonPage,
  IonSpinner,
  IonTitle,
  IonToolbar,
  onIonViewWillEnter,
  useIonRouter,
} from '@ionic/vue';

import { useAuth } from '@/composables/useAuth';
import { afficherToastErreur } from '@/utils/notifications';

const ionRouter = useIonRouter();
const { user, profile, chargerProfil } = useAuth();

const chargement = ref(true);

const initiales = computed(() => {
  const source = profile.value?.nom || user.value?.email || '?';
  return source.trim().charAt(0).toUpperCase();
});

const naviguer = (chemin: string) => {
  ionRouter.push(chemin);
};

onIonViewWillEnter(async () => {
  chargement.value = true;

  if (!user.value) {
    chargement.value = false;
    ionRouter.replace('/connexion');
    return;
  }

  try {
    await chargerProfil(user.value.uid);
  } catch (e) {
    console.error(e);
    await afficherToastErreur('Impossible de charger le profil.');
  } finally {
    chargement.value = false;
  }
});
</script>

<style scoped>
.profil {
  max-width: 480px;
  margin: 0 auto;
}

.profil__avatar {
  display: flex;
  justify-content: center;
  margin: 1rem 0 0.75rem;
}

ion-avatar {
  width: 96px;
  height: 96px;
  border: 2px solid var(--ion-color-primary);
}

.profil__initiales {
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

.profil__nom,
.profil__email {
  text-align: center;
}

.profil__nom {
  font-size: 1.5rem;
  margin-bottom: 0.25rem;
}

.profil__email {
  color: var(--ion-color-medium);
  margin-bottom: 1.5rem;
}

.profil__libelle {
  color: var(--ion-color-medium);
  font-size: 0.8rem;
  margin-bottom: 0.2rem;
}

.profil__vide {
  padding-top: 2rem;
}
</style>
