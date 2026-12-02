<template>
  <ion-page class="discussion-page">
    <ion-header class="discussion-header">
      <ion-toolbar>
        <div class="discussion-header__bar">
          <ion-back-button default-href="/conversations" text="" />
          <span class="discussion-header__avatar">
            <img v-if="autreUtilisateur?.photoUrl" :src="autreUtilisateur.photoUrl" alt="" />
            <span v-else>{{ initialesAutreUtilisateur }}</span>
          </span>
          <div class="discussion-header__identity">
            <strong>{{ titre }}</strong>
            <span>Conversation FindIt</span>
          </div>
          <ion-button
            class="discussion-header__profile"
            fill="clear"
            aria-label="Mon profil"
            @click="ionRouter.push('/profil')"
          >
            <ion-icon :icon="personCircleOutline" />
          </ion-button>
        </div>
      </ion-toolbar>
    </ion-header>

    <ion-content ref="contentRef" class="discussion-content">
      <div v-if="chargement" class="discussion-state">
        <ion-spinner name="dots" />
        <span>Chargement de la discussion...</span>
      </div>
      <ion-note v-else-if="erreur" class="discussion-error" color="danger">{{ erreur }}</ion-note>

      <template v-else>
        <div v-if="publication" class="discussion-context">
          <button type="button" class="discussion-announcement" @click="ouvrirPublication">
            <span class="discussion-announcement__image">
              <img v-if="publication.photoUrls[0]" :src="publication.photoUrls[0]" alt="" />
              <ion-icon v-else :icon="imagesOutline" />
            </span>
            <span class="discussion-announcement__body">
              <span class="discussion-announcement__status">
                <badge-statut :statut="publication.statut" />
                <span>{{ libelleVille(publication.villeId) }}</span>
              </span>
              <strong>{{ publication.objet }}</strong>
              <span>Voir l'annonce</span>
            </span>
            <ion-icon class="discussion-announcement__arrow" :icon="chevronForwardOutline" />
          </button>
        </div>

        <div v-if="!messages.length" class="discussion-empty">
          <p>Cette conversation commence ici.</p>
          <span>Envoie un message à {{ titre }} au sujet de cette annonce.</span>
        </div>

        <div v-else class="discussion-messages">
          <template v-for="(message, index) in messages" :key="message.id">
            <div v-if="afficherDateMessage(index)" class="discussion-date">
              <span>{{ libelleDateMessage(message.dateEnvoi) }}</span>
            </div>

            <div
              :class="[
                'discussion-message',
                message.expediteurId === uid
                  ? 'discussion-message--moi'
                  : 'discussion-message--autre',
              ]"
            >
              <span v-if="message.expediteurId !== uid" class="discussion-message__avatar">
                <img v-if="autreUtilisateur?.photoUrl" :src="autreUtilisateur.photoUrl" alt="" />
                <span v-else>{{ initialesAutreUtilisateur }}</span>
              </span>
              <div class="discussion-message__bubble">
                <img
                  v-if="message.photoUrl"
                  class="discussion-message__photo"
                  :src="message.photoUrl"
                  alt="Photo envoyée dans la conversation"
                  loading="lazy"
                />
                <p v-if="message.contenu">{{ message.contenu }}</p>
                <div class="discussion-message__meta">
                  {{ heureMessage(message.dateEnvoi) }}
                  <ion-icon
                    v-if="message.expediteurId === uid"
                    :class="{ 'discussion-message__read': message.lu }"
                    :icon="message.lu ? checkmarkDoneOutline : checkmarkOutline"
                    :aria-label="message.lu ? 'Lu' : 'Envoyé'"
                  />
                  <ion-button
                    v-if="message.expediteurId === uid"
                    class="discussion-message__delete"
                    fill="clear"
                    :disabled="messageSuppressionEnCours !== ''"
                    :aria-label="`Supprimer le message envoyé à ${heureMessage(message.dateEnvoi)}`"
                    @click.stop="confirmerSuppressionMessage(message)"
                  >
                    <ion-spinner v-if="messageSuppressionEnCours === message.id" name="dots" />
                    <ion-icon v-else :icon="trashOutline" />
                  </ion-button>
                </div>
              </div>
            </div>
          </template>
        </div>
      </template>
    </ion-content>

    <ion-footer class="discussion-footer">
      <ion-toolbar>
        <form class="discussion-composer" @submit.prevent="soumettre">
          <input
            ref="inputPhoto"
            class="discussion-composer__file"
            type="file"
            accept="image/*"
            aria-label="Choisir une photo"
            @change="surChangementPhoto"
          />
          <div v-if="photoSelectionnee" class="discussion-composer__preview">
            <img :src="photoSelectionnee" alt="Aperçu de la photo à envoyer" />
            <span>Photo prête à envoyer</span>
            <ion-button
              type="button"
              class="discussion-composer__remove"
              fill="solid"
              aria-label="Retirer la photo"
              :disabled="envoiEnCours || compressionPhotoEnCours"
              @click="retirerPhoto"
            >
              <ion-icon :icon="closeCircleOutline" />
            </ion-button>
          </div>
          <ion-note v-if="erreurPhoto" class="discussion-composer__error" color="danger">
            {{ erreurPhoto }}
          </ion-note>
          <ion-note v-else-if="compressionPhotoEnCours" class="discussion-composer__notice">
            Compression de la photo en cours…
          </ion-note>
          <div class="discussion-composer__row">
            <ion-button
              type="button"
              class="discussion-composer__emoji"
              fill="clear"
              aria-label="Ajouter un sourire"
              @click="ajouterEmoji"
            >
              <ion-icon :icon="happyOutline" />
            </ion-button>
            <ion-button
              type="button"
              class="discussion-composer__attachment"
              fill="clear"
              aria-label="Prendre une photo"
              :disabled="chargement || envoiEnCours || compressionPhotoEnCours"
              @click="prendrePhoto"
            >
              <ion-icon :icon="cameraOutline" />
            </ion-button>
            <ion-button
              type="button"
              class="discussion-composer__attachment"
              fill="clear"
              aria-label="Choisir une photo dans la galerie"
              :disabled="chargement || envoiEnCours || compressionPhotoEnCours"
              @click="ouvrirSelecteurPhoto"
            >
              <ion-icon :icon="imagesOutline" />
            </ion-button>
            <ion-textarea
              v-model="nouveauMessage"
              class="discussion-composer__input"
              placeholder="Écris ton message..."
              :disabled="chargement || envoiEnCours || compressionPhotoEnCours"
              :rows="1"
              :auto-grow="true"
              aria-label="Message"
              @keydown.enter.exact.prevent="soumettre"
            />
            <ion-button
              type="submit"
              class="discussion-composer__send"
              :disabled="
                envoiEnCours ||
                chargement ||
                compressionPhotoEnCours ||
                (!nouveauMessage.trim() && !photoSelectionnee)
              "
              aria-label="Envoyer le message"
            >
              <ion-spinner v-if="envoiEnCours" name="dots" />
              <ion-icon v-else :icon="sendOutline" />
            </ion-button>
          </div>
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
  IonContent,
  IonFooter,
  IonHeader,
  IonIcon,
  IonNote,
  IonPage,
  IonSpinner,
  IonTextarea,
  IonToolbar,
  alertController,
  onIonViewWillEnter,
  useIonRouter,
} from '@ionic/vue';
import {
  checkmarkDoneOutline,
  checkmarkOutline,
  chevronForwardOutline,
  cameraOutline,
  closeCircleOutline,
  happyOutline,
  imagesOutline,
  personCircleOutline,
  sendOutline,
  trashOutline,
} from 'ionicons/icons';
import BadgeStatut from '@/components/BadgeStatut.vue';
import { useAuth } from '@/composables/useAuth';
import { useDiscussion } from '@/composables/useMessages';
import type { Publication } from '@/models/publication.model';
import type { Utilisateur } from '@/models/utilisateur.model';
import { getPublication, ouvrirCameraTelephone } from '@/services/publicationService';
import { compresserEtConvertirEnBase64 } from '@/services/photoService';
import { validerPhoto } from '@/services/storageService';
import { getUtilisateur } from '@/services/utilisateurService';
import { supprimerMessage } from '@/services/messageService';
import { afficherToastErreur, afficherToastSucces } from '@/utils/notifications';
import { useReferentiels } from '@/composables/usePublications';

const route = useRoute();
const ionRouter = useIonRouter();
const { user } = useAuth();
const { conversation, messages, chargement, envoiEnCours, erreur, charger, envoyer } =
  useDiscussion();
const { chargerReferentiels, libelleVille } = useReferentiels();

const contentRef = ref<InstanceType<typeof IonContent> | null>(null);
const nouveauMessage = ref('');
const inputPhoto = ref<HTMLInputElement | null>(null);
const photoSelectionnee = ref('');
const compressionPhotoEnCours = ref(false);
const erreurPhoto = ref('');
const messageSuppressionEnCours = ref('');
const autreUtilisateur = ref<Utilisateur | null>(null);
const publication = ref<Publication | null>(null);

const uid = computed(() => user.value?.uid ?? '');
const conversationId = computed(() => {
  const valeur = route.params.id;
  return typeof valeur === 'string' ? valeur : '';
});
const titre = computed(() => autreUtilisateur.value?.nom || 'Discussion');
const initialesAutreUtilisateur = computed(() => {
  const nom = titre.value.trim();
  return (
    nom
      .split(/\s+/)
      .slice(0, 2)
      .map((partie) => partie[0]?.toUpperCase() ?? '')
      .join('') || '?'
  );
});

async function chargerContexte(): Promise<void> {
  autreUtilisateur.value = null;
  publication.value = null;

  const conv = conversation.value;
  if (!conv) return;

  const autreId = conv.participants.find((participant) => participant !== uid.value) ?? '';
  try {
    await chargerReferentiels();
    const [profil, pub] = await Promise.all([
      autreId ? getUtilisateur(autreId) : Promise.resolve(null),
      conv.publicationId ? getPublication(conv.publicationId) : Promise.resolve(null),
    ]);
    autreUtilisateur.value = profil;
    publication.value = pub;
  } catch (e) {
    console.error(e);
    await afficherToastErreur('Impossible de charger le contexte de la discussion.');
  }
}

async function defilerBas(): Promise<void> {
  await nextTick();
  const element = (
    contentRef.value as { $el?: { scrollToBottom?: (duration?: number) => Promise<void> } } | null
  )?.$el;
  if (element?.scrollToBottom) await element.scrollToBottom(200);
}

function afficherDateMessage(index: number): boolean {
  if (index === 0) return true;
  const dateCourante = messages.value[index]?.dateEnvoi;
  const datePrecedente = messages.value[index - 1]?.dateEnvoi;
  if (!dateCourante || !datePrecedente) return false;
  return (
    dateCourante.getFullYear() !== datePrecedente.getFullYear() ||
    dateCourante.getMonth() !== datePrecedente.getMonth() ||
    dateCourante.getDate() !== datePrecedente.getDate()
  );
}

function libelleDateMessage(date: Date): string {
  if (!date || Number.isNaN(date.getTime())) return '';
  const maintenant = new Date();
  const aujourdHui = new Date(
    maintenant.getFullYear(),
    maintenant.getMonth(),
    maintenant.getDate(),
  );
  const dateMessage = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  if (dateMessage.getTime() === aujourdHui.getTime()) return "Aujourd'hui";
  const hier = new Date(aujourdHui);
  hier.setDate(hier.getDate() - 1);
  if (dateMessage.getTime() === hier.getTime()) return 'Hier';
  return date.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
}

function heureMessage(date: Date): string {
  if (!date || Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

function ouvrirPublication(): void {
  if (publication.value) ionRouter.push(`/publication/${publication.value.id}`);
}

function ajouterEmoji(): void {
  nouveauMessage.value = `${nouveauMessage.value}${nouveauMessage.value ? ' ' : ''}😊`;
}

function ouvrirSelecteurPhoto(): void {
  inputPhoto.value?.click();
}

async function surChangementPhoto(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  const fichier = input.files?.[0] ?? null;
  input.value = '';
  if (fichier) await preparerPhoto(fichier);
}

async function prendrePhoto(): Promise<void> {
  erreurPhoto.value = '';
  try {
    const fichier = await ouvrirCameraTelephone();
    if (fichier) await preparerPhoto(fichier);
  } catch (e) {
    erreurPhoto.value =
      e instanceof Error ? e.message : 'Impossible de prendre une photo avec la caméra.';
  }
}

async function preparerPhoto(fichier: File): Promise<void> {
  erreurPhoto.value = '';
  const erreur = validerPhoto(fichier);
  if (erreur) {
    erreurPhoto.value = erreur;
    return;
  }

  compressionPhotoEnCours.value = true;
  try {
    photoSelectionnee.value = await compresserEtConvertirEnBase64(fichier);
  } catch (e) {
    erreurPhoto.value = e instanceof Error ? e.message : 'Impossible de traiter cette photo.';
  } finally {
    compressionPhotoEnCours.value = false;
  }
}

function retirerPhoto(): void {
  photoSelectionnee.value = '';
  erreurPhoto.value = '';
}

async function confirmerSuppressionMessage(
  message: (typeof messages.value)[number],
): Promise<void> {
  const alerte = await alertController.create({
    header: 'Supprimer ce message ?',
    message: 'Cette action supprimera définitivement le message pour tous les participants.',
    buttons: [
      { text: 'Annuler', role: 'cancel' },
      {
        text: 'Supprimer',
        role: 'destructive',
        handler: async () => {
          if (messageSuppressionEnCours.value) return false;
          messageSuppressionEnCours.value = message.id;
          try {
            await supprimerMessage(conversationId.value, message.id, uid.value);
            await afficherToastSucces('Message supprimé.');
          } catch (e) {
            console.error(e);
            await afficherToastErreur('La suppression du message a échoué.');
          } finally {
            messageSuppressionEnCours.value = '';
          }
        },
      },
    ],
  });
  await alerte.present();
}

watch(conversation, () => {
  void chargerContexte();
});

watch(messages, () => {
  void defilerBas();
});

async function soumettre(): Promise<void> {
  const texte = nouveauMessage.value.trim();
  const photo = photoSelectionnee.value;
  if (
    (!texte && !photo) ||
    !conversationId.value ||
    !uid.value ||
    envoiEnCours.value ||
    compressionPhotoEnCours.value
  )
    return;

  const ok = await envoyer(conversationId.value, uid.value, texte, photo);
  if (ok) {
    nouveauMessage.value = '';
    photoSelectionnee.value = '';
    erreurPhoto.value = '';
    await defilerBas();
  } else {
    await afficherToastErreur('Le message n’a pas pu être envoyé.');
  }
}

onIonViewWillEnter(async () => {
  if (!conversationId.value || !uid.value) return;
  nouveauMessage.value = '';
  photoSelectionnee.value = '';
  erreurPhoto.value = '';
  await charger(conversationId.value, uid.value);
  await chargerContexte();
  await defilerBas();
});
</script>

<style scoped>
.discussion-page {
  --chat-primary: var(--ion-color-primary, #3880ff);
  --chat-ink: #1d2137;
  --chat-muted: #777d91;
  --chat-background: #f8f7fd;
  --chat-surface: var(--ion-background-color, #fff);
}

.discussion-header ion-toolbar {
  --background: var(--chat-surface);
  --min-height: 60px;
  --padding-start: 5px;
  --padding-end: 10px;
}

.discussion-header__bar {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 7px;
}

.discussion-header__bar > ion-back-button {
  flex: 0 0 auto;
  --color: var(--chat-ink);
}

.discussion-header__avatar,
.discussion-message__avatar {
  display: grid;
  flex: 0 0 auto;
  overflow: hidden;
  place-items: center;
  border: 2px solid #e6e3ff;
  border-radius: 50%;
  background: #e8e7ff;
  color: var(--chat-primary);
  font-size: 0.68rem;
  font-weight: 750;
}

.discussion-header__avatar {
  width: 35px;
  height: 35px;
}

.discussion-header__avatar img,
.discussion-message__avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.discussion-header__identity {
  display: grid;
  min-width: 0;
  flex: 1;
  gap: 2px;
}

.discussion-header__identity strong {
  overflow: hidden;
  color: var(--chat-ink);
  font-size: 0.8rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.discussion-header__identity > span {
  color: var(--chat-muted);
  font-size: 0.64rem;
}

.discussion-header__profile {
  flex: 0 0 auto;
  margin: 0;
  --color: var(--chat-primary);
  font-size: 1.65rem;
}

.discussion-content {
  --background: var(--chat-background);
  --padding-bottom: 12px;
}

.discussion-context {
  width: min(100% - 24px, 760px);
  margin: 10px auto 4px;
}

.discussion-announcement {
  display: flex;
  width: 100%;
  min-width: 0;
  align-items: center;
  gap: 10px;
  padding: 8px;
  border: 1px solid #e9e8f3;
  border-radius: 13px;
  background: #fff;
  color: inherit;
  text-align: left;
}

.discussion-announcement__image {
  display: grid;
  width: 48px;
  height: 48px;
  flex: 0 0 auto;
  overflow: hidden;
  place-items: center;
  border-radius: 9px;
  background: #eff0f6;
  color: #777d91;
  font-size: 1.1rem;
}

.discussion-announcement__image img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.discussion-announcement__body {
  display: grid;
  min-width: 0;
  flex: 1;
  gap: 3px;
}

.discussion-announcement__status {
  display: flex;
  align-items: center;
  gap: 7px;
  color: var(--chat-muted);
  font-size: 0.62rem;
}

.discussion-announcement__body > strong {
  overflow: hidden;
  color: var(--chat-ink);
  font-size: 0.76rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.discussion-announcement__body > span:last-child {
  color: var(--chat-primary);
  font-size: 0.62rem;
  font-weight: 650;
}

.discussion-announcement__arrow {
  flex: 0 0 auto;
  color: var(--chat-primary);
}

.discussion-messages {
  display: flex;
  width: min(100%, 820px);
  flex-direction: column;
  gap: 9px;
  margin: 0 auto;
  padding: 12px 16px 18px;
}

.discussion-date {
  display: flex;
  justify-content: center;
  margin: 4px 0;
}

.discussion-date span {
  padding: 5px 10px;
  border-radius: 999px;
  background: #eae9ff;
  color: #555b76;
  font-size: 0.62rem;
  font-weight: 650;
}

.discussion-message {
  display: flex;
  align-items: flex-end;
  gap: 6px;
}

.discussion-message--moi {
  justify-content: flex-end;
}

.discussion-message--autre {
  justify-content: flex-start;
}

.discussion-message__avatar {
  width: 25px;
  height: 25px;
  margin-bottom: 17px;
  border-width: 1px;
  font-size: 0.55rem;
}

.discussion-message__bubble {
  display: grid;
  min-width: 0;
  max-width: min(78%, 560px);
  gap: 5px;
  padding: 10px 12px 7px;
  border: 1px solid #eeedf5;
  border-radius: 15px 15px 15px 5px;
  background: #fff;
  color: #34384c;
  box-shadow: 0 2px 6px rgb(34 38 68 / 3%);
}

.discussion-message--moi .discussion-message__bubble {
  border-color: transparent;
  border-radius: 15px 15px 5px 15px;
  background: var(--chat-primary);
  color: #fff;
}

.discussion-message__bubble p {
  margin: 0;
  font-size: 0.78rem;
  line-height: 1.45;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

.discussion-message__photo {
  display: block;
  width: min(100%, 360px);
  max-height: 360px;
  border-radius: 9px;
  object-fit: contain;
}

.discussion-message__meta {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 3px;
  color: currentcolor;
  font-size: 0.57rem;
  opacity: 0.75;
}

.discussion-message__delete {
  width: 24px;
  min-width: 24px;
  height: 24px;
  margin: 0 0 0 2px;
  --color: #fff;
  --padding-start: 0;
  --padding-end: 0;
  font-size: 0.8rem;
}

.discussion-message__meta ion-icon {
  font-size: 0.76rem;
}

.discussion-message__meta .discussion-message__read {
  color: #a6e9ff;
  opacity: 1;
}

.discussion-state,
.discussion-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 36px 18px;
  color: var(--chat-muted);
  text-align: center;
}

.discussion-empty p {
  margin: 0;
  color: var(--chat-ink);
  font-size: 0.9rem;
  font-weight: 700;
}

.discussion-empty span {
  font-size: 0.76rem;
}

.discussion-error {
  display: block;
  padding: 16px;
}

.discussion-footer {
  position: relative;
  z-index: 2;
  flex: 0 0 auto;
  border-top: 1px solid #ecebf4;
  background: var(--chat-surface);
}

.discussion-footer ion-toolbar {
  --background: var(--chat-surface);
  --padding-start: 10px;
  --padding-end: 10px;
  --padding-top: 7px;
  --padding-bottom: 7px;
}

.discussion-composer {
  display: grid;
  width: min(100%, 820px);
  gap: 8px;
  margin: 0 auto;
}

.discussion-composer__file {
  display: none;
}

.discussion-composer__preview {
  display: flex;
  width: fit-content;
  max-width: 100%;
  min-height: 52px;
  align-items: center;
  gap: 8px;
  padding: 5px 8px;
  border: 1px solid #eeedf5;
  border-radius: 10px;
  color: #777d91;
  font-size: 0.68rem;
}

.discussion-composer__preview img {
  width: 42px;
  height: 42px;
  flex: 0 0 auto;
  border-radius: 6px;
  object-fit: cover;
}

.discussion-composer__remove {
  width: 34px;
  min-width: 34px;
  height: 34px;
  flex: 0 0 auto;
  margin: 0;
  --background: var(--ion-color-danger, #eb445a);
  --background-hover: var(--ion-color-danger-shade, #cf3c4f);
  --border-radius: 50%;
  --color: #fff;
  --padding-start: 0;
  --padding-end: 0;
  font-size: 1.15rem;
}

.discussion-composer__error,
.discussion-composer__notice {
  padding: 0 8px;
  font-size: 0.68rem;
}

.discussion-composer__row {
  display: flex;
  min-width: 0;
  align-items: flex-end;
  gap: 3px;
}

.discussion-composer__emoji {
  width: 38px;
  min-width: 38px;
  height: 38px;
  flex: 0 0 auto;
  margin: 0;
  --padding-start: 0;
  --padding-end: 0;
  --color: var(--ion-color-medium, #777d91);
  font-size: 1.2rem;
}

.discussion-composer__attachment {
  width: 38px;
  min-width: 38px;
  height: 38px;
  flex: 0 0 auto;
  margin: 0;
  --padding-start: 0;
  --padding-end: 0;
  --color: var(--ion-color-primary, #3880ff);
  font-size: 1.15rem;
}

.discussion-composer__input {
  display: block;
  min-width: 0;
  flex: 1;
  max-height: 110px;
  padding: 3px 12px;
  border: 1px solid var(--ion-color-step-150, #e1e4eb);
  border-radius: 20px;
  background: var(--ion-background-color, #f8f9fc);
  --color: var(--ion-text-color, #34384c);
  --placeholder-color: var(--ion-color-medium, #83889a);
  --placeholder-opacity: 1;
  font-size: 0.76rem;
}

.discussion-composer__input:focus-within {
  border-color: var(--ion-color-primary, #3880ff);
}

.discussion-composer__send {
  width: 38px;
  min-width: 38px;
  height: 38px;
  flex: 0 0 auto;
  margin: 0;
  --background: var(--chat-primary);
  --border-radius: 50%;
  --color: #fff;
  --padding-start: 0;
  --padding-end: 0;
  font-size: 1rem;
}

.discussion-composer__send[disabled] {
  --background: #d7d8e5;
  --color: #fff;
}

@media (max-width: 380px) {
  .discussion-context {
    width: calc(100% - 18px);
  }

  .discussion-messages {
    padding-right: 10px;
    padding-left: 10px;
  }

  .discussion-message__bubble {
    max-width: 84%;
  }

  .discussion-composer {
    gap: 3px;
  }

  .discussion-composer__emoji,
  .discussion-composer__attachment,
  .discussion-composer__send {
    width: 36px;
    min-width: 36px;
    height: 36px;
  }
}
</style>
