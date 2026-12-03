<template>
  <ion-page>
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button default-href="/profil" />
        </ion-buttons>
        <ion-title>Mes publications</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <actualiser-contenu :actualiser="actualiser" />
      <div class="mes-publications">
        <div class="mes-publications__intro">
          <p>Publications de</p>
          <h1>{{ nomUtilisateur }}</h1>
          <span
            >{{ publications.length }} publication{{ publications.length === 1 ? '' : 's' }}</span
          >
        </div>

        <div v-if="chargement" class="ion-text-center mes-publications__state">
          <ion-spinner name="dots" />
          <p>Chargement de tes publications...</p>
        </div>

        <ion-note v-else-if="erreur" color="danger">{{ erreur }}</ion-note>

        <div v-else-if="!publications.length" class="ion-text-center mes-publications__state">
          <p>Tu n'as pas encore publié d'objet.</p>
          <ion-button @click="ionRouter.push('/publier')">Publier un objet</ion-button>
        </div>

        <template v-else>
          <div class="publication-cards">
            <publication-card
              v-for="publication in publications"
              :key="publication.id"
              :publication="publication"
              :categorie="libelleCategorie(publication.categorieId)"
              :ville="libelleVille(publication.villeId)"
              @ouvrir="ouvrir"
            />
          </div>
        </template>
      </div>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonNote,
  IonPage,
  IonSpinner,
  IonTitle,
  IonToolbar,
  onIonViewWillEnter,
  useIonRouter,
} from '@ionic/vue';
import PublicationCard from '@/components/PublicationCard.vue';
import ActualiserContenu from '@/components/ActualiserContenu.vue';
import { useAuth } from '@/composables/useAuth';
import { useReferentiels } from '@/composables/usePublications';
import type { Publication } from '@/models/publication.model';
import { getPublicationsParAuteur } from '@/services/publicationService';

const ionRouter = useIonRouter();
const { user, profile } = useAuth();
const { chargerReferentiels, libelleCategorie, libelleVille } = useReferentiels();
const publications = ref<Publication[]>([]);
const chargement = ref(true);
const erreur = ref('');
const nomUtilisateur = computed(
  () => profile.value?.nom || user.value?.displayName || user.value?.email || 'Utilisateur',
);

function ouvrir(id: string): void {
  ionRouter.push(`/publication/${id}`);
}

async function charger(afficherChargement = true): Promise<void> {
  if (!user.value) {
    ionRouter.replace('/connexion');
    return;
  }

  if (afficherChargement) chargement.value = true;
  erreur.value = '';
  try {
    await chargerReferentiels();
    publications.value = await getPublicationsParAuteur(user.value.uid);
  } catch (e) {
    console.error(e);
    erreur.value = 'Impossible de charger tes publications.';
  } finally {
    if (afficherChargement) chargement.value = false;
  }
}

async function actualiser(): Promise<void> {
  await chargerReferentiels(true);
  await charger(false);
}

onIonViewWillEnter(() => charger());
</script>

<style scoped>
.mes-publications {
  max-width: 1100px;
  margin: 0 auto;
}

.mes-publications__intro {
  margin: 4px 2px 16px;
}

.mes-publications__intro p {
  margin: 0 0 3px;
  color: var(--ion-color-medium);
  font-size: 0.85rem;
}

.mes-publications__intro h1 {
  margin: 0 0 5px;
  font-size: 1.35rem;
}

.mes-publications__intro span {
  color: var(--ion-color-medium);
  font-size: 0.8rem;
}

.mes-publications__state {
  padding: 32px 12px;
}
</style>
