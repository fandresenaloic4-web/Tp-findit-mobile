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
              {{ nombreInterlocuteurs }}
            </span>
          </button>
        </div>
      </div>
    </ion-header>

    <ion-content class="conversations-content">
      <actualiser-contenu :actualiser="actualiser" />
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

        <section
          v-for="groupe in groupesFiltres"
          :key="groupe.utilisateurId"
          class="conversation-group"
          :aria-label="`Discussions avec ${groupe.nom}`"
        >
          <header class="conversation-group__header">
            <span class="conversation-group__avatar-wrap">
              <img
                v-if="groupe.photoUrl"
                class="conversation-group__avatar"
                :src="groupe.photoUrl"
                alt=""
              />
              <span v-else class="conversation-group__avatar conversation-group__avatar--initiales">
                {{ groupe.initiales }}
              </span>
            </span>
            <span class="conversation-group__identity">
              <strong>{{ groupe.nom }}</strong>
              <span>
                {{ groupe.conversations.length }}
                {{
                  groupe.conversations.length === 1
                    ? 'publication discutée'
                    : 'publications discutées'
                }}
              </span>
            </span>
            <span v-if="groupe.nombreNonLus" class="conversation-group__unread-count">
              {{ groupe.nombreNonLus }}
            </span>
          </header>

          <button
            v-for="conversation in groupe.conversations"
            :key="conversation.id"
            type="button"
            class="conversation-thread"
            :class="{ 'conversation-thread--unread': estNonLue(conversation) }"
            :aria-label="`Ouvrir la discussion avec ${groupe.nom} au sujet de ${objetPublication(conversation)}`"
            @click="ouvrir(conversation.id)"
          >
            <span class="conversation-thread__main">
              <span class="conversation-thread__topline">
                <strong>{{ objetPublication(conversation) }}</strong>
                <time>{{ dateCourte(conversation.dateDernierMessage) }}</time>
              </span>
              <span class="conversation-thread__preview">
                <ion-icon
                  v-if="conversation.dernierExpediteurId === uid && conversation.dernierMessage"
                  :icon="checkmarkDoneOutline"
                  class="conversation-thread__sent"
                />
                {{ conversation.dernierMessage || 'Nouvelle conversation' }}
              </span>
            </span>

            <span v-if="photoPublication(conversation)" class="conversation-thread__image">
              <img :src="photoPublication(conversation)" alt="" />
            </span>
            <span v-else class="conversation-thread__image conversation-thread__image--empty">
              <ion-icon :icon="imagesOutline" />
            </span>
            <span v-if="estNonLue(conversation)" class="conversation-thread__unread" />
          </button>
        </section>
      </main>
    </ion-content>

    <ion-button class="conversations-new" @click="demarrerConversation">
      <ion-icon slot="start" :icon="addCircleOutline" />
      Nouvelle discussion
    </ion-button>
  </ion-page>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import {
  IonButton,
  IonContent,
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
  chatbubbleEllipsesOutline,
  checkmarkDoneOutline,
  closeCircleOutline,
  imagesOutline,
  searchOutline,
} from 'ionicons/icons';
import ActualiserContenu from '@/components/ActualiserContenu.vue';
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
const groupesFiltres = computed(() => {
  const groupes = new Map<
    string,
    {
      utilisateurId: string;
      nom: string;
      photoUrl: string;
      initiales: string;
      nombreNonLus: number;
      conversations: Conversation[];
    }
  >();

  for (const conversation of conversationsFiltrees.value) {
    const utilisateurId = autreParticipantId(conversation);
    if (!utilisateurId) continue;

    let groupe = groupes.get(utilisateurId);
    if (!groupe) {
      const nom = nomParticipant(conversation);
      groupe = {
        utilisateurId,
        nom,
        photoUrl: photoParticipant(conversation),
        initiales: initialesParticipant(conversation),
        nombreNonLus: 0,
        conversations: [],
      };
      groupes.set(utilisateurId, groupe);
    }

    groupe.conversations.push(conversation);
    if (estNonLue(conversation)) groupe.nombreNonLus += 1;
  }

  return [...groupes.values()];
});
const nombreInterlocuteurs = computed(() => {
  return new Set(
    conversations.value.map((conversation) => autreParticipantId(conversation)).filter(Boolean),
  ).size;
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

async function actualiser(): Promise<void> {
  await chargerDetails(conversations.value, true);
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

.conversation-group {
  overflow: hidden;
  border: 1px solid #eeedf5;
  border-radius: 15px;
  background: var(--messages-surface);
  box-shadow: 0 3px 12px rgb(34 38 68 / 3%);
}

.conversation-group__header {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 10px;
  padding: 11px;
}

.conversation-group__avatar-wrap {
  width: 42px;
  height: 42px;
  flex: 0 0 auto;
}

.conversation-group__avatar {
  display: grid;
  width: 100%;
  height: 100%;
  place-items: center;
  overflow: hidden;
  border: 2px solid #e6e3ff;
  border-radius: 50%;
  background: #e8e7ff;
  color: var(--messages-primary);
  font-size: 0.78rem;
  font-weight: 750;
  object-fit: cover;
}

.conversation-group__identity {
  display: grid;
  min-width: 0;
  flex: 1;
  gap: 3px;
}

.conversation-group__identity strong {
  overflow: hidden;
  color: var(--messages-ink);
  font-size: 0.82rem;
  font-weight: 750;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.conversation-group__identity > span {
  color: var(--messages-muted);
  font-size: 0.63rem;
}

.conversation-group__unread-count {
  display: grid;
  min-width: 20px;
  height: 20px;
  flex: 0 0 auto;
  place-items: center;
  padding: 0 5px;
  border-radius: 999px;
  background: var(--messages-primary);
  color: #fff;
  font-size: 0.62rem;
  font-weight: 700;
}

.conversation-thread {
  position: relative;
  display: flex;
  width: 100%;
  min-width: 0;
  min-height: 62px;
  align-items: center;
  gap: 9px;
  padding: 9px 11px 9px 18px;
  border: 0;
  border-top: 1px solid #f0eff6;
  background: #fff;
  color: inherit;
  text-align: left;
}

.conversation-thread--unread {
  background: #fbfaff;
}

.conversation-thread__main {
  display: grid;
  min-width: 0;
  flex: 1;
  gap: 5px;
}

.conversation-thread__topline {
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.conversation-thread__topline strong {
  overflow: hidden;
  color: var(--messages-ink);
  font-size: 0.75rem;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.conversation-thread__topline time {
  flex: 0 0 auto;
  color: var(--messages-primary);
  font-size: 0.62rem;
  font-weight: 650;
}

.conversation-thread__preview {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 4px;
  overflow: hidden;
  color: #565b70;
  font-size: 0.69rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.conversation-thread--unread .conversation-thread__preview {
  color: #272b40;
  font-weight: 650;
}

.conversation-thread__sent {
  flex: 0 0 auto;
  color: var(--messages-primary);
  font-size: 0.82rem;
}

.conversation-thread__image {
  display: grid;
  width: 40px;
  height: 40px;
  flex: 0 0 auto;
  place-items: center;
  overflow: hidden;
  border-radius: 9px;
  background: #eff0f6;
}

.conversation-thread__image img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.conversation-thread__image--empty {
  color: #8a8fa2;
  font-size: 1.05rem;
}

.conversation-thread__unread {
  width: 8px;
  height: 8px;
  flex: 0 0 auto;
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

@media (max-width: 360px) {
  .conversations-tools {
    padding-right: 10px;
    padding-left: 10px;
  }

  .conversations-list {
    padding-right: 10px;
    padding-left: 10px;
  }

  .conversation-group__header {
    gap: 8px;
    padding: 9px;
  }

  .conversation-group__avatar-wrap {
    width: 38px;
    height: 38px;
  }

  .conversation-thread {
    gap: 7px;
    padding-right: 8px;
    padding-left: 12px;
  }

  .conversation-thread__image {
    width: 34px;
    height: 34px;
  }
}
</style>
