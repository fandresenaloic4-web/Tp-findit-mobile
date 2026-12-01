<template>
  <ion-page class="conversations-page">
    <ion-header class="conversations-header">
      <ion-toolbar>
        <div class="conversations-header__bar">
          <div class="conversations-heading">
            <h1>Messages</h1>
            <span v-if="nombreNonLus" class="conversations-heading__count">
              {{ nombreNonLus }}
            </span>
          </div>
          <ion-button
            class="conversations-header__action"
            fill="clear"
            aria-label="Démarrer une conversation"
            @click="demarrerConversation"
          >
            <ion-icon :icon="createOutline" />
          </ion-button>
          <ion-button
            class="conversations-header__profile"
            fill="clear"
            aria-label="Mon profil"
            @click="ionRouter.push('/profil')"
          >
            <ion-icon :icon="personCircleOutline" />
          </ion-button>
        </div>
      </ion-toolbar>

      <div class="conversations-tools">
        <label class="conversations-search">
          <ion-icon :icon="searchOutline" />
          <input
            v-model="recherche"
            type="search"
            placeholder="Rechercher une discussion ou un objet..."
            aria-label="Rechercher une discussion ou un objet"
          />
          <button
            v-if="recherche"
            type="button"
            aria-label="Effacer la recherche"
            @click="recherche = ''"
          >
            <ion-icon :icon="closeCircleOutline" />
          </button>
        </label>

        <div class="conversation-filters" aria-label="Filtrer les conversations">
          <button
            v-for="filtre in filtres"
            :key="filtre.valeur"
            type="button"
            :class="[
              'conversation-filter',
              { 'conversation-filter--active': filtreActif === filtre.valeur },
            ]"
            :aria-pressed="filtreActif === filtre.valeur"
            @click="filtreActif = filtre.valeur"
          >
            <ion-icon v-if="filtre.icone" :icon="filtre.icone" />
            {{ filtre.libelle }}
            <span v-if="filtre.valeur === 'toutes'" class="conversation-filter__count">
              {{ conversations.length }}
            </span>
          </button>
        </div>
      </div>
    </ion-header>

    <ion-content class="conversations-content">
      <main class="conversations-list">
        <div v-if="chargement" class="conversations-state">
          <ion-spinner name="dots" />
          <span>Chargement des conversations...</span>
        </div>

        <ion-note v-else-if="erreur" class="conversations-error" color="danger">
          {{ erreur }}
        </ion-note>

        <div v-else-if="!conversations.length" class="conversations-empty">
          <span class="conversations-empty__icon"
            ><ion-icon :icon="chatbubbleEllipsesOutline"
          /></span>
          <h2>Pas encore de messages</h2>
          <p>Choisissez une publication pour contacter son auteur et commencer une discussion.</p>
          <ion-button @click="demarrerConversation">Explorer les publications</ion-button>
        </div>

        <template v-else-if="!conversationsFiltrees.length">
          <p class="conversations-empty-filter">
            Aucune discussion ne correspond à cette recherche.
          </p>
        </template>

        <button
          v-for="conversation in conversationsFiltrees"
          :key="conversation.id"
          type="button"
          class="conversation-card"
          :class="{ 'conversation-card--unread': estNonLue(conversation) }"
          @click="ouvrir(conversation.id)"
        >
          <span class="conversation-card__avatar-wrap">
            <img
              v-if="photoParticipant(conversation)"
              class="conversation-card__avatar"
              :src="photoParticipant(conversation)"
              alt=""
            />
            <span v-else class="conversation-card__avatar conversation-card__avatar--initiales">
              {{ initialesParticipant(conversation) }}
            </span>
          </span>

          <span class="conversation-card__main">
            <span class="conversation-card__topline">
              <strong>{{ nomParticipant(conversation) }}</strong>
              <time>{{ dateCourte(conversation.dateDernierMessage) }}</time>
            </span>
            <span class="conversation-card__object">
              <ion-icon :icon="imagesOutline" />
              {{ objetPublication(conversation) }}
            </span>
            <span class="conversation-card__preview">
              <ion-icon
                v-if="conversation.dernierExpediteurId === uid && conversation.dernierMessage"
                :icon="checkmarkDoneOutline"
                class="conversation-card__sent"
              />
              {{ conversation.dernierMessage || 'Nouvelle conversation' }}
            </span>
          </span>

          <span v-if="photoPublication(conversation)" class="conversation-card__object-image">
            <img :src="photoPublication(conversation)" alt="" />
          </span>
          <span
            v-else
            class="conversation-card__object-image conversation-card__object-image--empty"
          >
            <ion-icon :icon="imagesOutline" />
          </span>
          <span v-if="estNonLue(conversation)" class="conversation-card__unread" />
        </button>
      </main>
    </ion-content>

    <ion-button class="conversations-new" @click="demarrerConversation">
      <ion-icon slot="start" :icon="addCircleOutline" />
      Nouvelle discussion
    </ion-button>

    <ion-footer class="conversations-footer">
      <nav class="conversations-navigation" aria-label="Navigation principale">
        <button @click="ionRouter.push('/publications')">
          <ion-icon :icon="homeOutline" /><span>Accueil</span>
        </button>
        <button @click="ionRouter.push('/recherche')">
          <ion-icon :icon="compassOutline" /><span>Explorer</span>
        </button>
        <button class="conversations-navigation__create" @click="demarrerConversation">
          <ion-icon :icon="addOutline" /><span class="sr-only">Publier</span>
        </button>
        <button class="conversations-navigation__active" aria-current="page">
          <ion-icon :icon="chatbubblesOutline" /><span>Messages</span>
        </button>
        <button @click="ionRouter.push('/profil')">
          <ion-icon :icon="personOutline" /><span>Profil</span>
        </button>
      </nav>
    </ion-footer>
  </ion-page>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import {
  IonButton,
  IonContent,
  IonFooter,
  IonHeader,
  IonIcon,
  IonNote,
  IonPage,
  IonSpinner,
  IonToolbar,
  onIonViewWillEnter,
  useIonRouter,
} from '@ionic/vue';
import {
  addCircleOutline,
  addOutline,
  chatbubbleEllipsesOutline,
  chatbubblesOutline,
  checkmarkDoneOutline,
  closeCircleOutline,
  compassOutline,
  createOutline,
  homeOutline,
  imagesOutline,
  personCircleOutline,
  personOutline,
  searchOutline,
} from 'ionicons/icons';
import { useAuth } from '@/composables/useAuth';
import { useConversations } from '@/composables/useMessages';
import type { Conversation } from '@/models/conversation.model';
import type { Message } from '@/models/message.model';
import type { Publication } from '@/models/publication.model';
import type { Utilisateur } from '@/models/utilisateur.model';
import { getDernierMessageConversation } from '@/services/messageService';
import { getPublication } from '@/services/publicationService';
import { getUtilisateur } from '@/services/utilisateurService';

type FiltreConversation = 'toutes' | 'retrouvees' | 'perdues';

const ionRouter = useIonRouter();
const { user } = useAuth();
const { conversations, chargement, erreur, observer } = useConversations();
const recherche = ref('');
const filtreActif = ref<FiltreConversation>('toutes');
const profils = ref<Record<string, Utilisateur | null>>({});
const publications = ref<Record<string, Publication | null>>({});
const derniersMessages = ref<Record<string, Message | null>>({});
const dernierMessageIdVerifie = new Map<string, string>();
const filtres = [
  { valeur: 'toutes' as const, libelle: 'Toutes', icone: null },
  { valeur: 'retrouvees' as const, libelle: 'Objets trouvés', icone: checkmarkDoneOutline },
  { valeur: 'perdues' as const, libelle: 'Objets perdus', icone: closeCircleOutline },
];
const uid = computed(() => user.value?.uid ?? '');
const nombreNonLus = computed(
  () => conversations.value.filter((conversation) => estNonLue(conversation)).length,
);
const conversationsFiltrees = computed(() => {
  const texte = recherche.value.trim().toLocaleLowerCase('fr');
  return conversations.value.filter((conversation) => {
    const publication = publications.value[conversation.publicationId];
    const correspondAuStatut =
      filtreActif.value === 'toutes' ||
      (filtreActif.value === 'perdues'
        ? publication?.statut === 'perdu'
        : publication?.statut === 'retrouve' || publication?.statut === 'recupere');
    const correspondAuTexte =
      !texte ||
      nomParticipant(conversation).toLocaleLowerCase('fr').includes(texte) ||
      objetPublication(conversation).toLocaleLowerCase('fr').includes(texte) ||
      conversation.dernierMessage.toLocaleLowerCase('fr').includes(texte);
    return correspondAuStatut && correspondAuTexte;
  });
});

function autreParticipantId(conversation: Conversation): string {
  return conversation.participants.find((participant) => participant !== uid.value) ?? '';
}

function nomParticipant(conversation: Conversation): string {
  return profils.value[autreParticipantId(conversation)]?.nom || 'Utilisateur';
}

function photoParticipant(conversation: Conversation): string {
  return profils.value[autreParticipantId(conversation)]?.photoUrl ?? '';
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

function photoPublication(conversation: Conversation): string {
  return publications.value[conversation.publicationId]?.photoUrls[0] ?? '';
}

function dateCourte(date: Date): string {
  if (!date || Number.isNaN(date.getTime())) return '';
  const maintenant = new Date();
  const aujourdHui = new Date(
    maintenant.getFullYear(),
    maintenant.getMonth(),
    maintenant.getDate(),
  );
  const dateMessage = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const ecart = Math.round((aujourdHui.getTime() - dateMessage.getTime()) / 86_400_000);
  if (ecart === 0) return date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  if (ecart === 1) return 'Hier';
  if (ecart < 7) return date.toLocaleDateString('fr-FR', { weekday: 'short' });
  return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

function estNonLue(conversation: Conversation): boolean {
  const dernierMessage = derniersMessages.value[conversation.id];
  return !!dernierMessage && !dernierMessage.lu && dernierMessage.expediteurId !== uid.value;
}

async function chargerDetails(items: Conversation[], forcerLectureMessages = false): Promise<void> {
  const idsParticipants = [
    ...new Set(items.map((item) => autreParticipantId(item)).filter(Boolean)),
  ];
  await Promise.all([
    ...idsParticipants
      .filter((id) => profils.value[id] === undefined)
      .map(async (id) => {
        try {
          profils.value[id] = await getUtilisateur(id);
        } catch (e) {
          console.error('Impossible de charger le profil du participant.', e);
          profils.value[id] = null;
        }
      }),
    ...items
      .filter((item) => publications.value[item.publicationId] === undefined)
      .map(async (item) => {
        try {
          publications.value[item.publicationId] = await getPublication(item.publicationId);
        } catch (e) {
          console.error('Impossible de charger la publication de la conversation.', e);
          publications.value[item.publicationId] = null;
        }
      }),
    ...items
      .filter(
        (item) =>
          forcerLectureMessages || dernierMessageIdVerifie.get(item.id) !== item.dernierMessageId,
      )
      .map(async (item) => {
        try {
          derniersMessages.value[item.id] = await getDernierMessageConversation(item.id);
          dernierMessageIdVerifie.set(item.id, item.dernierMessageId);
        } catch (e) {
          console.error('Impossible de vérifier le dernier message.', e);
          derniersMessages.value[item.id] = null;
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
  if (!uid.value) return;
  void chargerDetails(conversations.value, true);
  observer(uid.value);
});
</script>

<style scoped>
.conversations-page {
  --messages-primary: #5046e5;
  --messages-ink: #1d2137;
  --messages-muted: #73788d;
  --messages-background: #f8f7fd;
  --messages-surface: #fff;
}

.conversations-header ion-toolbar {
  --background: var(--messages-surface);
  --min-height: 58px;
  --padding-start: 16px;
  --padding-end: 12px;
}

.conversations-header__bar {
  display: flex;
  align-items: center;
  gap: 8px;
}

.conversations-heading {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 7px;
}

.conversations-heading h1 {
  margin: 0;
  color: var(--messages-ink);
  font-size: 1.15rem;
  font-weight: 750;
}

.conversations-heading__count {
  display: grid;
  min-width: 20px;
  height: 20px;
  place-items: center;
  padding: 0 5px;
  border-radius: 999px;
  background: var(--messages-primary);
  color: #fff;
  font-size: 0.65rem;
  font-weight: 700;
}

.conversations-header__action,
.conversations-header__profile {
  margin: 0;
  --color: var(--messages-ink);
  font-size: 1.35rem;
}

.conversations-header__profile {
  --color: var(--messages-primary);
  font-size: 1.8rem;
}

.conversations-tools {
  display: grid;
  gap: 8px;
  padding: 8px 16px 12px;
  background: var(--messages-surface);
}

.conversations-search {
  display: flex;
  min-width: 0;
  min-height: 43px;
  align-items: center;
  gap: 9px;
  padding: 0 12px;
  border-radius: 12px;
  background: #f0f1ff;
  color: #777d91;
}

.conversations-search > ion-icon {
  flex: 0 0 auto;
  font-size: 1rem;
}

.conversations-search input {
  width: 100%;
  min-width: 0;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--messages-ink);
  font: inherit;
  font-size: 0.77rem;
}

.conversations-search input::placeholder {
  color: #7a8094;
  opacity: 1;
}

.conversations-search button {
  display: grid;
  flex: 0 0 auto;
  place-items: center;
  padding: 3px;
  border: 0;
  background: transparent;
  color: var(--messages-muted);
  font-size: 1rem;
}

.conversation-filters {
  display: flex;
  gap: 6px;
  overflow-x: auto;
  scrollbar-width: none;
}

.conversation-filters::-webkit-scrollbar {
  display: none;
}

.conversation-filter {
  display: inline-flex;
  min-height: 31px;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 0 12px;
  border: 0;
  border-radius: 999px;
  background: #f0f1ff;
  color: #4b5065;
  font: inherit;
  font-size: 0.68rem;
  font-weight: 650;
  white-space: nowrap;
}

.conversation-filter ion-icon {
  color: #df9b32;
  font-size: 0.8rem;
}

.conversation-filter:last-child ion-icon {
  color: #dd4664;
}

.conversation-filter--active {
  background: var(--messages-primary);
  color: #fff;
}

.conversation-filter--active ion-icon {
  color: #fff;
}

.conversation-filter__count {
  display: grid;
  min-width: 17px;
  height: 17px;
  place-items: center;
  border-radius: 50%;
  background: #fff;
  color: var(--messages-primary);
  font-size: 0.62rem;
  font-weight: 750;
}

.conversations-content {
  --background: var(--messages-background);
}

.conversations-list {
  display: grid;
  width: min(100%, 760px);
  gap: 7px;
  margin: 0 auto;
  padding: 12px 16px 100px;
}

.conversation-card {
  position: relative;
  display: flex;
  width: 100%;
  min-width: 0;
  min-height: 86px;
  align-items: center;
  gap: 11px;
  padding: 10px 11px;
  border: 1px solid #eeedf5;
  border-radius: 15px;
  background: var(--messages-surface);
  color: inherit;
  text-align: left;
  box-shadow: 0 3px 12px rgb(34 38 68 / 3%);
}

.conversation-card--unread {
  border-color: #e8e7ff;
  background: #fff;
}

.conversation-card__avatar-wrap {
  position: relative;
  width: 46px;
  height: 46px;
  flex: 0 0 auto;
}

.conversation-card__avatar {
  display: block;
  width: 100%;
  height: 100%;
  border: 2px solid #e6e3ff;
  border-radius: 50%;
  object-fit: cover;
}

.conversation-card__avatar--initiales {
  display: grid;
  place-items: center;
  background: #e8e7ff;
  color: var(--messages-primary);
  font-size: 0.86rem;
  font-weight: 750;
}

.conversation-card__main {
  display: grid;
  min-width: 0;
  flex: 1;
  gap: 4px;
}

.conversation-card__topline {
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.conversation-card__topline strong {
  overflow: hidden;
  color: var(--messages-ink);
  font-size: 0.84rem;
  font-weight: 750;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.conversation-card__topline time {
  flex: 0 0 auto;
  color: var(--messages-primary);
  font-size: 0.64rem;
  font-weight: 650;
}

.conversation-card__object {
  display: inline-flex;
  width: fit-content;
  max-width: 100%;
  align-items: center;
  gap: 4px;
  overflow: hidden;
  padding: 3px 7px;
  border-radius: 999px;
  background: #eeefff;
  color: #4e55a0;
  font-size: 0.62rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.conversation-card__object ion-icon {
  flex: 0 0 auto;
  font-size: 0.75rem;
}

.conversation-card__preview {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 4px;
  overflow: hidden;
  color: #565b70;
  font-size: 0.72rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.conversation-card--unread .conversation-card__preview {
  color: #272b40;
  font-weight: 650;
}

.conversation-card__sent {
  flex: 0 0 auto;
  color: var(--messages-primary);
  font-size: 0.82rem;
}

.conversation-card__object-image {
  display: grid;
  width: 43px;
  height: 43px;
  flex: 0 0 auto;
  place-items: center;
  overflow: hidden;
  border-radius: 9px;
  background: #eff0f6;
}

.conversation-card__object-image img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.conversation-card__object-image--empty {
  color: #8a8fa2;
  font-size: 1.1rem;
}

.conversation-card__unread {
  position: absolute;
  top: 8px;
  right: 8px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #e83e62;
}

.conversations-state,
.conversations-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 40px 18px;
  color: var(--messages-muted);
  text-align: center;
}

.conversations-empty {
  margin-top: 20px;
}

.conversations-empty h2 {
  margin: 0;
  color: var(--messages-ink);
  font-size: 1.1rem;
}

.conversations-empty p,
.conversations-empty-filter {
  max-width: 320px;
  margin: 0;
  font-size: 0.82rem;
  line-height: 1.45;
}

.conversations-empty__icon {
  display: grid;
  width: 56px;
  height: 56px;
  place-items: center;
  border-radius: 50%;
  background: #e9e8ff;
  color: var(--messages-primary);
  font-size: 1.6rem;
}

.conversations-error {
  display: block;
  padding: 12px;
}

.conversations-new {
  position: fixed;
  z-index: 10;
  right: max(18px, calc((100vw - 760px) / 2 + 18px));
  bottom: calc(76px + env(safe-area-inset-bottom));
  min-height: 45px;
  margin: 0;
  --background: var(--messages-primary);
  --border-radius: 999px;
  --box-shadow: 0 5px 16px rgb(80 70 229 / 25%);
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: none;
}

.conversations-footer {
  border-top: 1px solid #eeedf5;
  background: var(--messages-surface);
}

.conversations-navigation {
  display: grid;
  width: min(100%, 760px);
  min-height: 58px;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  margin: 0 auto;
  padding: 4px 5px max(4px, env(safe-area-inset-bottom));
}

.conversations-navigation button {
  display: flex;
  min-width: 0;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  border: 0;
  background: transparent;
  color: #73788d;
  font: inherit;
  font-size: 0.59rem;
  font-weight: 600;
}

.conversations-navigation button ion-icon {
  font-size: 1.1rem;
}

.conversations-navigation .conversations-navigation__active {
  color: var(--messages-primary);
}

.conversations-navigation .conversations-navigation__create {
  width: 42px;
  height: 42px;
  justify-self: center;
  border-radius: 50%;
  background: var(--messages-primary);
  color: #fff;
  font-size: 1.45rem;
  box-shadow: 0 4px 10px rgb(80 70 229 / 20%);
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
}

@media (max-width: 360px) {
  .conversations-tools {
    padding-right: 10px;
    padding-left: 10px;
  }

  .conversations-list {
    padding-right: 10px;
    padding-left: 10px;
  }

  .conversation-card {
    gap: 8px;
    padding: 9px 8px;
  }

  .conversation-card__avatar-wrap {
    width: 40px;
    height: 40px;
  }

  .conversation-card__object-image {
    width: 36px;
    height: 36px;
  }
}
</style>
