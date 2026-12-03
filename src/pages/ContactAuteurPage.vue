<template>
  <ion-page>
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start"><ion-back-button default-href="/publications" /></ion-buttons>
        <ion-title>Contacter l'auteur</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <actualiser-contenu :actualiser="charger" />
      <main class="contact-auteur">
        <div v-if="chargement" class="ion-text-center"><ion-spinner /></div>

        <template v-else-if="auteur">
          <h2>{{ auteur.nom }}</h2>
          <p v-if="objet">
            À propos de l'objet : <strong>{{ objet }}</strong>
          </p>

          <ion-list>
            <ion-item>
              <ion-label>
                <h3>E-mail</h3>
                <p>{{ auteur.email }}</p>
              </ion-label>
            </ion-item>
            <ion-item v-if="auteur.telephone">
              <ion-label>
                <h3>Téléphone</h3>
                <p>{{ auteur.telephone }}</p>
              </ion-label>
            </ion-item>
          </ion-list>

          <ion-button expand="block" @click="envoyerMessageAuteur"> Envoyer un message </ion-button>
          <ion-button expand="block" fill="outline" :disabled="!auteur.email" @click="envoyerEmail">
            Envoyer un e-mail
          </ion-button>
          <ion-button expand="block" fill="outline" :disabled="!auteur.telephone" @click="appeler">
            Appeler
          </ion-button>
        </template>

        <ion-note v-else color="medium">
          {{ erreur || 'Les informations de contact ne sont pas disponibles.' }}
        </ion-note>
      </main>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute } from 'vue-router';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  IonPage,
  IonSpinner,
  IonTitle,
  IonToolbar,
  onIonViewWillEnter,
  useIonRouter,
} from '@ionic/vue';
import { useAuth } from '@/composables/useAuth';
import ActualiserContenu from '@/components/ActualiserContenu.vue';
import { getUserProfile, type UserProfile } from '@/services/authService';
import { creerOuRecupererConversation } from '@/services/messageService';
import { getPublication } from '@/services/publicationService';
import { afficherToastErreur } from '@/utils/notifications';

const route = useRoute();
const ionRouter = useIonRouter();
const { user } = useAuth();
const id = computed(() => {
  const valeur = route.params.id;
  return typeof valeur === 'string' ? valeur : '';
});

const auteur = ref<UserProfile | null>(null);
const auteurId = ref('');
const chargement = ref(true);
const erreur = ref('');
const objet = ref('');

async function charger(): Promise<void> {
  chargement.value = true;
  erreur.value = '';

  try {
    const publication = id.value ? await getPublication(id.value) : null;
    objet.value = publication?.objet ?? '';
    auteurId.value = publication?.auteurId ?? '';
    auteur.value = publication ? await getUserProfile(publication.auteurId) : null;
  } catch (e) {
    console.error(e);
    auteur.value = null;
    auteurId.value = '';
    erreur.value = 'Impossible de charger les informations de contact.';
  } finally {
    chargement.value = false;
  }
}

async function envoyerMessageAuteur(): Promise<void> {
  if (!user.value || !id.value || !auteurId.value) return;

  try {
    const conversationId = await creerOuRecupererConversation(
      id.value,
      auteurId.value,
      user.value.uid,
    );
    ionRouter.push(`/discussion/${conversationId}`);
  } catch (e) {
    console.error(e);
    await afficherToastErreur('Impossible de démarrer la conversation.');
  }
}

function envoyerEmail(): void {
  if (auteur.value?.email) window.location.href = `mailto:${auteur.value.email}`;
}

function appeler(): void {
  if (auteur.value?.telephone) window.location.href = `tel:${auteur.value.telephone}`;
}

onIonViewWillEnter(charger);
</script>

<style scoped>
.contact-auteur {
  width: min(100%, 620px);
  margin: 0 auto;
}

.contact-auteur h2 {
  overflow-wrap: anywhere;
}

.contact-auteur ion-list {
  margin: 12px 0;
}

.contact-auteur ion-label p {
  overflow-wrap: anywhere;
}
</style>
