<template>
  <ion-page>
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start"><ion-back-button default-href="/conversations" /></ion-buttons>
        <ion-title>{{ titre }}</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content ref="contentRef" class="discussion-content">
      <div v-if="chargement" class="ion-text-center ion-padding">
        <ion-spinner />
      </div>
      <ion-note v-else-if="erreur" color="danger" class="ion-padding">{{ erreur }}</ion-note>

      <template v-else>
        <div v-if="publication" class="contexte-publication ion-padding-horizontal ion-padding-top">
          <ion-note>
            À propos de : <strong>{{ publication.objet }}</strong>
          </ion-note>
        </div>

        <div v-if="!messages.length" class="ion-padding ion-text-center etat-vide">
          <p>Aucun message. Envoyez le premier message.</p>
        </div>

        <div v-else class="messages">
          <div
            v-for="message in messages"
            :key="message.id"
            :class="['message', message.expediteurId === uid ? 'message--moi' : 'message--autre']"
          >
            <div class="message__bulle">
              <p class="message__contenu">{{ message.contenu }}</p>
              <p class="message__meta">
                {{ formaterDateHeure(message.dateEnvoi) }}
                <span v-if="message.expediteurId === uid" class="message__lu">
                  {{ message.lu ? ' · Lu' : '' }}
                </span>
              </p>
            </div>
          </div>
        </div>
      </template>
    </ion-content>

    <ion-footer v-if="!chargement && !erreur">
      <ion-toolbar>
        <form class="form-message" @submit.prevent="soumettre">
          <ion-input
            v-model="nouveauMessage"
            placeholder="Écrire un message..."
            :disabled="envoiEnCours"
            aria-label="Message"
            class="form-message__input"
            @keydown.enter.exact.prevent="soumettre"
          />
          <ion-button
            type="submit"
            fill="clear"
            :disabled="envoiEnCours || !nouveauMessage.trim()"
            aria-label="Envoyer"
          >
            <ion-icon slot="icon-only" :icon="send" />
          </ion-button>
        </form>
      </ion-toolbar>
    </ion-footer>
  </ion-page>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonFooter,
  IonHeader,
  IonIcon,
  IonInput,
  IonNote,
  IonPage,
  IonSpinner,
  IonTitle,
  IonToolbar,
  onIonViewWillEnter,
} from '@ionic/vue';
import { send } from 'ionicons/icons';
import { useAuth } from '@/composables/useAuth';
import { useDiscussion } from '@/composables/useMessages';
import type { Publication } from '@/models/publication.model';
import type { Utilisateur } from '@/models/utilisateur.model';
import { getPublication } from '@/services/publicationService';
import { getUtilisateur } from '@/services/utilisateurService';
import { formaterDateHeure } from '@/utils/date';
import { afficherToastErreur } from '@/utils/notifications';

const route = useRoute();
const { user } = useAuth();
const { conversation, messages, chargement, envoiEnCours, erreur, charger, envoyer } =
  useDiscussion();

const contentRef = ref<InstanceType<typeof IonContent> | null>(null);
const nouveauMessage = ref('');
const autreUtilisateur = ref<Utilisateur | null>(null);
const publication = ref<Publication | null>(null);

const uid = computed(() => user.value?.uid ?? '');
const conversationId = computed(() => {
  const valeur = route.params.id;
  return typeof valeur === 'string' ? valeur : '';
});
const titre = computed(() => autreUtilisateur.value?.nom || 'Discussion');

async function chargerContexte(): Promise<void> {
  autreUtilisateur.value = null;
  publication.value = null;

  const conv = conversation.value;
  if (!conv) return;

  const autreId = conv.participants.find((participant) => participant !== uid.value) ?? '';
  try {
    const [profil, pub] = await Promise.all([
      autreId ? getUtilisateur(autreId) : Promise.resolve(null),
      conv.publicationId ? getPublication(conv.publicationId) : Promise.resolve(null),
    ]);
    autreUtilisateur.value = profil;
    publication.value = pub;
  } catch (e) {
    console.error(e);
  }
}

async function defilerBas(): Promise<void> {
  await nextTick();
  const element = (contentRef.value as { $el?: { scrollToBottom?: (duration?: number) => Promise<void> } } | null)?.$el;
  if (element?.scrollToBottom) {
    await element.scrollToBottom(250);
  }
}

watch(conversation, () => {
  void chargerContexte();
});

watch(messages, () => {
  void defilerBas();
});

async function soumettre(): Promise<void> {
  const texte = nouveauMessage.value.trim();
  if (!texte || !conversationId.value || !uid.value) return;

  const ok = await envoyer(conversationId.value, uid.value, texte);
  if (ok) {
    nouveauMessage.value = '';
    await defilerBas();
  } else {
    await afficherToastErreur('Le message n’a pas pu être envoyé.');
  }
}

onIonViewWillEnter(async () => {
  if (!conversationId.value || !uid.value) return;
  nouveauMessage.value = '';
  await charger(conversationId.value, uid.value);
  await chargerContexte();
  await defilerBas();
});
</script>

<style scoped>
.discussion-content {
  --padding-bottom: 8px;
}

.contexte-publication {
  padding-bottom: 8px;
  border-bottom: 1px solid var(--ion-color-light-shade);
}

.etat-vide {
  color: var(--ion-color-medium);
  margin-top: 2rem;
}

.messages {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 16px 16px;
}

.message {
  display: flex;
}

.message--moi {
  justify-content: flex-end;
}

.message--autre {
  justify-content: flex-start;
}

.message__bulle {
  max-width: 80%;
  padding: 10px 12px;
  border-radius: 14px;
}

.message--moi .message__bulle {
  background: var(--ion-color-primary);
  color: var(--ion-color-primary-contrast);
  border-bottom-right-radius: 4px;
}

.message--autre .message__bulle {
  background: var(--ion-color-light);
  color: var(--ion-text-color);
  border-bottom-left-radius: 4px;
}

.message__contenu {
  margin: 0;
  white-space: pre-wrap;
  word-break: break-word;
}

.message__meta {
  margin: 4px 0 0;
  font-size: 0.72rem;
  opacity: 0.8;
  text-align: right;
}

.form-message {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px 8px;
}

.form-message__input {
  --padding-start: 12px;
  --padding-end: 12px;
  --background: var(--ion-color-light);
  border-radius: 20px;
}
</style>
