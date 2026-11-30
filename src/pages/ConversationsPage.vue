<template>
  <ion-page>
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start"><ion-back-button default-href="/accueil" /></ion-buttons>
        <ion-title>Conversations</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content>
      <div v-if="chargement" class="ion-text-center ion-padding">
        <ion-spinner />
      </div>
      <ion-note v-else-if="erreur" color="danger" class="ion-padding">{{ erreur }}</ion-note>
      <div v-else-if="!conversations.length" class="ion-padding ion-text-center etat-vide">
        <p>Aucune conversation pour le moment.</p>
        <p>Choisissez une publication pour contacter son auteur.</p>
        <ion-button expand="block" @click="demarrerConversation">
          Démarrer une conversation
        </ion-button>
      </div>

      <ion-list v-else>
        <ion-item
          v-for="conversation in conversations"
          :key="conversation.id"
          button
          :detail="true"
          @click="ouvrir(conversation.id)"
        >
          <ion-avatar slot="start">
            <img
              v-if="photoParticipant(conversation)"
              :src="photoParticipant(conversation)"
              alt="Photo de profil"
            />
            <div v-else class="avatar-initiales">
              {{ initialesParticipant(conversation) }}
            </div>
          </ion-avatar>
          <ion-label>
            <h2>{{ nomParticipant(conversation) }}</h2>
            <p>{{ objetPublication(conversation) }}</p>
            <p class="dernier-message">
              {{ conversation.dernierMessage || 'Nouvelle conversation' }}
            </p>
          </ion-label>
          <ion-note slot="end" class="date-conversation">
            {{ formaterDateHeure(conversation.dateDernierMessage) }}
          </ion-note>
        </ion-item>
      </ion-list>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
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
  IonNote,
  IonPage,
  IonSpinner,
  IonTitle,
  IonToolbar,
  onIonViewWillEnter,
  useIonRouter,
} from '@ionic/vue';
import { useAuth } from '@/composables/useAuth';
import { useConversations } from '@/composables/useMessages';
import type { Conversation } from '@/models/conversation.model';
import type { Publication } from '@/models/publication.model';
import type { Utilisateur } from '@/models/utilisateur.model';
import { getPublication } from '@/services/publicationService';
import { getUtilisateur } from '@/services/utilisateurService';
import { formaterDateHeure } from '@/utils/date';

const ionRouter = useIonRouter();
const { user } = useAuth();
const { conversations, chargement, erreur, observer } = useConversations();

const profils = ref<Record<string, Utilisateur | null>>({});
const publications = ref<Record<string, Publication | null>>({});

function autreParticipantId(conversation: Conversation): string {
  const uid = user.value?.uid ?? '';
  return conversation.participants.find((participant) => participant !== uid) ?? '';
}

function nomParticipant(conversation: Conversation): string {
  const profil = profils.value[autreParticipantId(conversation)];
  return profil?.nom || 'Utilisateur';
}

function photoParticipant(conversation: Conversation): string {
  const profil = profils.value[autreParticipantId(conversation)];
  return profil?.photoUrl ?? '';
}

function initialesParticipant(conversation: Conversation): string {
  const nom = nomParticipant(conversation).trim();
  if (!nom) return '?';
  return nom
    .split(/\s+/)
    .slice(0, 2)
    .map((partie) => partie[0]?.toUpperCase() ?? '')
    .join('');
}

function objetPublication(conversation: Conversation): string {
  return publications.value[conversation.publicationId]?.objet ?? 'Publication';
}

async function chargerDetails(items: Conversation[]): Promise<void> {
  const uid = user.value?.uid ?? '';
  const idsParticipants = [
    ...new Set(items.map((item) => item.participants.find((p) => p !== uid) ?? '').filter(Boolean)),
  ];
  const idsPublications = [...new Set(items.map((item) => item.publicationId).filter(Boolean))];

  await Promise.all([
    ...idsParticipants
      .filter((id) => profils.value[id] === undefined)
      .map(async (id) => {
        try {
          profils.value[id] = await getUtilisateur(id);
        } catch (e) {
          console.error(e);
          profils.value[id] = null;
        }
      }),
    ...idsPublications
      .filter((id) => publications.value[id] === undefined)
      .map(async (id) => {
        try {
          publications.value[id] = await getPublication(id);
        } catch (e) {
          console.error(e);
          publications.value[id] = null;
        }
      }),
  ]);
}

watch(conversations, (items) => {
  void chargerDetails(items);
});

function ouvrir(conversationId: string): void {
  ionRouter.push(`/discussion/${conversationId}`);
}

function demarrerConversation(): void {
  ionRouter.push('/publications');
}

onIonViewWillEnter(() => {
  const uid = user.value?.uid;
  if (!uid) return;
  observer(uid);
});
</script>

<style scoped>
.etat-vide {
  color: var(--ion-color-medium);
  margin-top: 2rem;
}

.avatar-initiales {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--ion-color-primary-tint);
  color: var(--ion-color-primary-contrast);
  font-weight: 700;
  font-size: 0.9rem;
}

.dernier-message {
  color: var(--ion-color-medium);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.date-conversation {
  font-size: 0.75rem;
  white-space: nowrap;
  margin-left: 8px;
}
</style>
