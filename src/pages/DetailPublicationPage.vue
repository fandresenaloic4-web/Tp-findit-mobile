<template>
  <ion-page class="detail-page">
    <ion-header class="detail-header">
      <ion-toolbar>
        <div class="detail-header__bar">
          <ion-back-button default-href="/publications" text="Retour" />
          <ion-title>Détail</ion-title>
          <span aria-hidden="true" />
        </div>
      </ion-toolbar>
    </ion-header>

    <ion-content class="detail-content">
      <actualiser-contenu :actualiser="actualiser" />
      <div v-if="chargement" class="detail-state">
        <ion-spinner name="dots" />
        <span>Chargement de la publication...</span>
      </div>
      <div v-else-if="introuvable" class="detail-state">
        <h1>Publication introuvable</h1>
        <p>Cette annonce n'existe plus ou a été supprimée.</p>
        <ion-button @click="ionRouter.replace('/publications')">Voir les publications</ion-button>
      </div>
      <div v-else-if="erreur" class="detail-state detail-state--error">
        <ion-note color="danger">{{ erreur }}</ion-note>
      </div>

      <template v-else-if="publication">
        <section class="detail-gallery" aria-label="Photos de la publication">
          <div
            v-if="publication.photoUrls.length"
            ref="galerieRef"
            class="detail-gallery__track"
            @scroll.passive="mettreAJourPhoto"
          >
            <img
              v-for="(url, index) in publication.photoUrls"
              :key="url"
              class="detail-gallery__image"
              :src="url"
              :alt="`${publication.objet}, photo ${index + 1}`"
              role="button"
              tabindex="0"
              :aria-label="`Agrandir la photo ${index + 1}`"
              @click="ouvrirPhoto(index)"
              @keydown.enter.prevent="ouvrirPhoto(index)"
              @keydown.space.prevent="ouvrirPhoto(index)"
            />
          </div>
          <div v-else class="detail-gallery__empty">
            <ion-icon :icon="imageOutline" />
            <span>Aucune photo disponible</span>
          </div>
          <span v-if="publication.photoUrls.length" class="detail-gallery__count">
            <ion-icon :icon="cameraOutline" />
            {{ indexPhoto + 1 }} / {{ publication.photoUrls.length }}
          </span>
          <div v-if="publication.photoUrls.length > 1" class="detail-gallery__dots">
            <button
              v-for="(_, index) in publication.photoUrls"
              :key="index"
              type="button"
              :aria-label="`Afficher la photo ${index + 1}`"
              :aria-current="index === indexPhoto ? 'true' : undefined"
              @click="allerAlaPhoto(index)"
            />
          </div>
        </section>

        <main class="detail-layout">
          <section class="detail-intro">
            <div class="detail-intro__line">
              <badge-statut :statut="publication.statut" />
              <span class="detail-intro__time">
                <ion-icon :icon="timeOutline" />
                {{ tempsEcoule(publication.datePublication) }}
              </span>
            </div>
            <h1>{{ publication.objet }}</h1>
            <p class="detail-description">
              {{ publication.description || 'Aucune description renseignée.' }}
            </p>
          </section>

          <section class="detail-section" aria-labelledby="detail-info-title">
            <div class="detail-section__heading">
              <h2 id="detail-info-title">Détails du signalement</h2>
              <span class="detail-reference">Réf. #{{ reference }}</span>
            </div>

            <div class="detail-facts">
              <article class="detail-fact">
                <span class="detail-fact__icon"><ion-icon :icon="briefcaseOutline" /></span>
                <span
                  ><small>Catégorie</small
                  ><strong>{{ libelleCategorie(publication.categorieId) }}</strong></span
                >
              </article>
              <article class="detail-fact">
                <span class="detail-fact__icon"><ion-icon :icon="businessOutline" /></span>
                <span
                  ><small>Ville</small
                  ><strong>{{ libelleVille(publication.villeId) }}</strong></span
                >
              </article>
              <article class="detail-fact detail-fact--location">
                <span class="detail-fact__icon detail-fact__icon--pink">
                  <ion-icon :icon="locationOutline" />
                </span>
                <span
                  ><small>Lieu précis</small
                  ><strong>{{ publication.localisation || 'Non précisé' }}</strong></span
                >
              </article>
              <article class="detail-fact detail-fact--date">
                <span class="detail-fact__icon"><ion-icon :icon="calendarOutline" /></span>
                <span>
                  <small>{{
                    publication.statut === 'perdu' ? 'Date de perte' : 'Date découverte'
                  }}</small>
                  <strong>{{ formaterDate(publication.dateTrouve) }}</strong>
                </span>
              </article>
              <article class="detail-fact detail-fact--date">
                <span class="detail-fact__icon"><ion-icon :icon="timeOutline" /></span>
                <span>
                  <small>Publication</small>
                  <strong>{{ formaterDateHeure(publication.datePublication) }}</strong>
                </span>
              </article>
            </div>
          </section>

          <section
            v-if="estAuteur"
            class="detail-section detail-owner"
            aria-label="Gérer la publication"
          >
            <ion-select
              label="Changer le statut"
              :value="publication.statut"
              @ionChange="surChangementStatut"
            >
              <ion-select-option v-for="statut in statuts" :key="statut.code" :value="statut.code">
                {{ statut.libelle }}
              </ion-select-option>
            </ion-select>
            <div class="detail-owner__buttons">
              <ion-button expand="block" fill="outline" @click="modifier">Modifier</ion-button>
              <ion-button
                expand="block"
                color="danger"
                fill="outline"
                @click="confirmerSuppression"
              >
                Supprimer
              </ion-button>
            </div>
          </section>

          <details v-if="historique.length" class="detail-history">
            <summary>Historique des statuts ({{ historique.length }})</summary>
            <div v-for="mouvement in historique" :key="mouvement.id" class="detail-history__entry">
              <badge-statut :statut="mouvement.statut" />
              <span>{{ formaterDateHeure(mouvement.dateChangement) }}</span>
            </div>
          </details>
        </main>
      </template>
    </ion-content>

    <ion-footer v-if="publication && !chargement && !erreur && !estAuteur" class="detail-footer">
      <div class="detail-footer__actions">
        <ion-button expand="block" class="detail-footer__discuss" @click="contacter">
          <ion-icon slot="start" :icon="chatbubbleEllipsesOutline" />
          Discuter avec l’auteur
        </ion-button>
        <ion-button
          expand="block"
          fill="clear"
          class="detail-footer__contact"
          @click="ionRouter.push(`/publication/${id}/contact`)"
        >
          <ion-icon slot="start" :icon="documentTextOutline" />
          Coordonnées de l'auteur
        </ion-button>
      </div>
    </ion-footer>

    <ion-modal
      class="photo-zoom-modal"
      :is-open="photoAgrandie !== null"
      :backdrop-dismiss="true"
      @did-dismiss="fermerPhoto"
    >
      <div class="photo-zoom">
        <div class="photo-zoom__toolbar">
          <span>
            {{
              photoAgrandie === null
                ? ''
                : `${photoAgrandie + 1} / ${publication?.photoUrls.length}`
            }}
          </span>
          <div class="photo-zoom__actions">
            <ion-button
              fill="clear"
              :disabled="zoomPhoto <= 1"
              aria-label="Réduire l’image"
              @click="dezoomerPhoto"
            >
              <ion-icon :icon="removeOutline" />
            </ion-button>
            <ion-button
              fill="clear"
              :disabled="zoomPhoto >= 3"
              aria-label="Agrandir l’image"
              @click="zoomerPhoto"
            >
              <ion-icon :icon="addOutline" />
            </ion-button>
            <ion-button fill="clear" aria-label="Fermer l’image" @click="fermerPhoto">
              <ion-icon :icon="closeOutline" />
            </ion-button>
          </div>
        </div>
        <div
          ref="photoViewportRef"
          class="photo-zoom__viewport"
          @pointerdown="demarrerGestePhoto"
          @pointermove="deplacerGestePhoto"
          @pointerup="terminerGestePhoto"
          @pointercancel="terminerGestePhoto"
        >
          <img
            v-if="photoAgrandieUrl"
            :src="photoAgrandieUrl"
            :alt="`${publication?.objet || 'Publication'}, photo agrandie`"
            :style="{
              transform: `translate3d(${deplacementPhoto.x}px, ${deplacementPhoto.y}px, 0) scale(${zoomPhoto})`,
            }"
          />
        </div>
        <span class="photo-zoom__hint">
          Pincez pour zoomer · glissez pour voir les autres photos
        </span>
      </div>
    </ion-modal>
  </ion-page>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import {
  IonBackButton,
  IonButton,
  IonContent,
  IonFooter,
  IonHeader,
  IonIcon,
  IonModal,
  IonNote,
  IonPage,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonTitle,
  IonToolbar,
  alertController,
  onIonViewWillEnter,
  useIonRouter,
} from '@ionic/vue';
import {
  briefcaseOutline,
  businessOutline,
  calendarOutline,
  cameraOutline,
  chatbubbleEllipsesOutline,
  closeOutline,
  documentTextOutline,
  addOutline,
  imageOutline,
  locationOutline,
  removeOutline,
  timeOutline,
} from 'ionicons/icons';
import BadgeStatut from '@/components/BadgeStatut.vue';
import ActualiserContenu from '@/components/ActualiserContenu.vue';
import { useAuth } from '@/composables/useAuth';
import { useReferentiels } from '@/composables/usePublications';
import type { Publication } from '@/models/publication.model';
import type { MouvementStatut } from '@/models/statut.model';
import { estStatutType } from '@/models/statut.model';
import { creerOuRecupererConversation } from '@/services/messageService';
import { getPublication, supprimerPublication } from '@/services/publicationService';
import { changerStatut, getHistoriqueStatuts, getStatuts } from '@/services/statutService';
import { formaterDate, formaterDateHeure } from '@/utils/date';
import { afficherToastErreur } from '@/utils/notifications';

const route = useRoute();
const ionRouter = useIonRouter();
const { user } = useAuth();
const { chargerReferentiels, libelleCategorie, libelleVille } = useReferentiels();
const statuts = getStatuts();

const publication = ref<Publication | null>(null);
const historique = ref<MouvementStatut[]>([]);
const chargement = ref(true);
const introuvable = ref(false);
const erreur = ref('');
const indexPhoto = ref(0);
const galerieRef = ref<HTMLDivElement | null>(null);
const suppressionEnCours = ref(false);
const photoAgrandie = ref<number | null>(null);
const zoomPhoto = ref(1);
const photoViewportRef = ref<HTMLDivElement | null>(null);
const deplacementPhoto = ref({ x: 0, y: 0 });
const pointsGeste = new Map<number, { x: number; y: number }>();
let debutGeste = { x: 0, y: 0 };
let deplacementDebutGeste = { x: 0, y: 0 };
let zoomDebutPincement = 1;
let distanceDebutPincement = 0;
let gesteAvecPincement = false;
const photoAgrandieUrl = computed(() => {
  const index = photoAgrandie.value;
  return index === null ? '' : (publication.value?.photoUrls[index] ?? '');
});

const id = computed(() => {
  const valeur = route.params.id;
  return typeof valeur === 'string' ? valeur : '';
});
const reference = computed(() => id.value.slice(0, 8).toUpperCase() || '—');
const estAuteur = computed(() => !!user.value && user.value.uid === publication.value?.auteurId);

async function charger(): Promise<void> {
  chargement.value = true;
  erreur.value = '';
  introuvable.value = false;
  indexPhoto.value = 0;

  try {
    await chargerReferentiels();
    publication.value = id.value ? await getPublication(id.value) : null;
    introuvable.value = !publication.value;
    historique.value = [];

    if (publication.value) {
      try {
        historique.value = await getHistoriqueStatuts(id.value);
      } catch (e) {
        console.error(e);
        historique.value = [];
      }
    }
  } catch (e) {
    console.error(e);
    erreur.value = 'Impossible de charger cette publication.';
  } finally {
    chargement.value = false;
  }
}

async function actualiser(): Promise<void> {
  await chargerReferentiels(true);
  await charger();
}

function mettreAJourPhoto(): void {
  const galerie = galerieRef.value;
  if (!galerie) return;
  const largeur = galerie.clientWidth;
  if (largeur > 0) indexPhoto.value = Math.round(galerie.scrollLeft / largeur);
}

function allerAlaPhoto(index: number): void {
  const galerie = galerieRef.value;
  if (!galerie) return;
  galerie.scrollTo({ left: index * galerie.clientWidth, behavior: 'smooth' });
}

function ouvrirPhoto(index: number): void {
  photoAgrandie.value = index;
  reinitialiserZoomPhoto();
}

function fermerPhoto(): void {
  photoAgrandie.value = null;
  pointsGeste.clear();
  reinitialiserZoomPhoto();
}

function reinitialiserZoomPhoto(): void {
  zoomPhoto.value = 1;
  deplacementPhoto.value = { x: 0, y: 0 };
}

function zoomerPhoto(): void {
  zoomPhoto.value = Math.min(3, zoomPhoto.value + 0.5);
  limiterDeplacementPhoto();
}

function dezoomerPhoto(): void {
  zoomPhoto.value = Math.max(1, zoomPhoto.value - 0.5);
  if (zoomPhoto.value === 1) deplacementPhoto.value = { x: 0, y: 0 };
  else limiterDeplacementPhoto();
}

function distanceEntrePoints(
  premier: { x: number; y: number },
  second: { x: number; y: number },
): number {
  return Math.hypot(second.x - premier.x, second.y - premier.y);
}

function limiterDeplacementPhoto(): void {
  const viewport = photoViewportRef.value;
  if (!viewport || zoomPhoto.value <= 1) {
    deplacementPhoto.value = { x: 0, y: 0 };
    return;
  }

  const limiteX = (viewport.clientWidth * (zoomPhoto.value - 1)) / 2;
  const limiteY = (viewport.clientHeight * (zoomPhoto.value - 1)) / 2;
  deplacementPhoto.value = {
    x: Math.max(-limiteX, Math.min(limiteX, deplacementPhoto.value.x)),
    y: Math.max(-limiteY, Math.min(limiteY, deplacementPhoto.value.y)),
  };
}

function demarrerGestePhoto(event: PointerEvent): void {
  const viewport = event.currentTarget;
  if (!(viewport instanceof HTMLElement)) return;

  viewport.setPointerCapture(event.pointerId);
  pointsGeste.set(event.pointerId, { x: event.clientX, y: event.clientY });

  if (pointsGeste.size === 1) {
    debutGeste = { x: event.clientX, y: event.clientY };
    deplacementDebutGeste = { ...deplacementPhoto.value };
    gesteAvecPincement = false;
  } else if (pointsGeste.size === 2) {
    const [premier, second] = [...pointsGeste.values()];
    gesteAvecPincement = true;
    distanceDebutPincement = distanceEntrePoints(premier, second);
    zoomDebutPincement = zoomPhoto.value;
  }
}

function deplacerGestePhoto(event: PointerEvent): void {
  if (!pointsGeste.has(event.pointerId)) return;
  pointsGeste.set(event.pointerId, { x: event.clientX, y: event.clientY });

  if (pointsGeste.size >= 2) {
    const [premier, second] = [...pointsGeste.values()];
    if (distanceDebutPincement <= 0) return;
    zoomPhoto.value = Math.max(
      1,
      Math.min(
        3,
        zoomDebutPincement * (distanceEntrePoints(premier, second) / distanceDebutPincement),
      ),
    );
    limiterDeplacementPhoto();
    return;
  }

  if (zoomPhoto.value > 1) {
    deplacementPhoto.value = {
      x: deplacementDebutGeste.x + event.clientX - debutGeste.x,
      y: deplacementDebutGeste.y + event.clientY - debutGeste.y,
    };
    limiterDeplacementPhoto();
  }
}

function terminerGestePhoto(event: PointerEvent): void {
  const viewport = event.currentTarget;
  if (!(viewport instanceof HTMLElement) || !pointsGeste.has(event.pointerId)) return;

  pointsGeste.delete(event.pointerId);
  if (viewport.hasPointerCapture(event.pointerId)) {
    viewport.releasePointerCapture(event.pointerId);
  }

  if (pointsGeste.size === 1) {
    const [pointRestant] = pointsGeste.values();
    debutGeste = { ...pointRestant };
    deplacementDebutGeste = { ...deplacementPhoto.value };
    return;
  }

  if (pointsGeste.size > 0) return;

  if (event.type === 'pointerup' && !gesteAvecPincement && zoomPhoto.value === 1) {
    const glissement = event.clientX - debutGeste.x;
    const photos = publication.value?.photoUrls ?? [];
    if (Math.abs(glissement) > 60 && photos.length > 1) {
      const indexActuel = photoAgrandie.value ?? 0;
      const sens = glissement < 0 ? 1 : -1;
      photoAgrandie.value = (indexActuel + sens + photos.length) % photos.length;
      reinitialiserZoomPhoto();
    }
  }

  gesteAvecPincement = false;
}

watch(
  () => id.value,
  () => fermerPhoto(),
);

function tempsEcoule(date: Date): string {
  if (!date || Number.isNaN(date.getTime()) || date.getTime() === 0) return 'Date inconnue';
  const minutes = Math.max(0, Math.floor((Date.now() - date.getTime()) / 60_000));
  if (minutes < 1) return "À l'instant";
  if (minutes < 60) return `Il y a ${minutes} min`;
  const heures = Math.floor(minutes / 60);
  if (heures < 24) return `Il y a ${heures} h`;
  const jours = Math.floor(heures / 24);
  if (jours < 30) return `Il y a ${jours} j`;
  return `Le ${formaterDate(date)}`;
}

async function surChangementStatut(evenement: Event): Promise<void> {
  const valeur = (evenement as CustomEvent<{ value: string }>).detail.value;
  if (!estStatutType(valeur) || !estAuteur.value || !publication.value) return;
  if (valeur === publication.value.statut) return;

  try {
    await changerStatut(id.value, valeur);
    await charger();
  } catch (e) {
    console.error(e);
    await afficherToastErreur('Le changement de statut a échoué.');
  }
}

async function confirmerSuppression(): Promise<void> {
  const alerte = await alertController.create({
    header: 'Supprimer la publication ?',
    message: 'Cette action est définitive.',
    buttons: [
      {
        text: 'Annuler',
        role: 'cancel',
        handler: () => !suppressionEnCours.value,
      },
      {
        text: 'Supprimer',
        role: 'destructive',
        handler: () => {
          if (!suppressionEnCours.value) void supprimerPuisRetourner(alerte);
          return false;
        },
      },
    ],
  });
  await alerte.present();
}

async function supprimerPuisRetourner(alerte: HTMLIonAlertElement): Promise<void> {
  suppressionEnCours.value = true;
  try {
    await supprimerPublication(id.value);
  } catch (e) {
    console.error(e);
    suppressionEnCours.value = false;
    await afficherToastErreur('La suppression a échoué. Vérifie ta connexion et réessaie.');
    return;
  }

  publication.value = null;
  await alerte.dismiss(undefined, 'confirm');
  ionRouter.replace('/publications');
}

async function contacter(): Promise<void> {
  if (!user.value) {
    ionRouter.push(`/connexion?redirect=${encodeURIComponent(`/publication/${id.value}`)}`);
    return;
  }
  if (!publication.value) return;

  try {
    const conversationId = await creerOuRecupererConversation(
      publication.value.id,
      publication.value.auteurId,
      user.value.uid,
    );
    ionRouter.push(`/discussion/${conversationId}`);
  } catch (e) {
    console.error(e);
    await afficherToastErreur('Impossible de démarrer la conversation.');
  }
}

function modifier(): void {
  ionRouter.push(`/publier/${id.value}`);
}

onIonViewWillEnter(charger);
</script>

<style scoped>
.detail-page {
  --detail-primary: #5046e5;
  --detail-ink: #1d2137;
  --detail-muted: #737990;
  --detail-background: #f8f7fd;
  --detail-surface: #fff;
}

.detail-header ion-toolbar {
  --background: var(--detail-surface);
  --min-height: 48px;
  --padding-start: 5px;
  --padding-end: 8px;
}

.detail-header__bar {
  display: flex;
  min-width: 0;
  align-items: center;
}

.detail-header__bar ion-back-button {
  flex: 1;
  --color: var(--detail-primary);
  font-size: 0.72rem;
}

.detail-header__bar ion-title {
  flex: 0 0 auto;
  padding: 0;
  color: var(--detail-ink);
  font-size: 0.82rem;
  font-weight: 700;
  text-align: center;
}

.detail-header__bar > span {
  flex: 1;
}

.detail-content {
  --background: var(--detail-background);
  --padding-bottom: 12px;
}

.detail-gallery {
  position: relative;
  width: 100%;
  height: clamp(210px, 58vw, 430px);
  overflow: hidden;
  background: #e7e8ef;
}

.detail-gallery__track {
  display: flex;
  width: 100%;
  height: 100%;
  overflow-x: auto;
  overscroll-behavior-x: contain;
  scroll-snap-type: x mandatory;
  scrollbar-width: none;
}

.detail-gallery__track::-webkit-scrollbar {
  display: none;
}

.detail-gallery__image {
  width: 100%;
  height: 100%;
  flex: 0 0 100%;
  object-fit: cover;
  scroll-snap-align: center;
  cursor: zoom-in;
}

.photo-zoom-modal {
  --width: 100%;
  --height: 100%;
  --border-radius: 0;
  --background: #090a10;
}

.photo-zoom {
  display: flex;
  width: 100%;
  height: 100%;
  flex-direction: column;
  background: #090a10;
  color: #fff;
}

.photo-zoom__toolbar {
  z-index: 1;
  display: flex;
  min-height: calc(56px + env(safe-area-inset-top, 0px));
  flex: 0 0 auto;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: env(safe-area-inset-top, 0px) 8px 0 16px;
  background: rgb(9 10 16 / 88%);
  font-size: 0.8rem;
  font-weight: 650;
}

.photo-zoom__actions {
  display: flex;
  align-items: center;
}

.photo-zoom__actions ion-button {
  width: 44px;
  min-height: 44px;
  margin: 0;
  --color: #fff;
}

.photo-zoom__actions ion-icon {
  font-size: 1.35rem;
}

.photo-zoom__viewport {
  display: grid;
  min-height: 0;
  flex: 1 1 auto;
  overflow: hidden;
  place-items: center;
  overscroll-behavior: contain;
  touch-action: none;
}

.photo-zoom__viewport img {
  display: block;
  width: 100%;
  height: 100%;
  flex: 0 0 auto;
  object-fit: contain;
  pointer-events: none;
  user-select: none;
}

.photo-zoom__hint {
  padding: 8px 12px max(12px, env(safe-area-inset-bottom, 0px));
  color: rgb(255 255 255 / 68%);
  font-size: 0.7rem;
  text-align: center;
}

.detail-gallery__empty {
  display: flex;
  width: 100%;
  height: 100%;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: #777d91;
  font-size: 0.75rem;
}

.detail-gallery__empty ion-icon {
  font-size: 2rem;
}

.detail-gallery__count {
  position: absolute;
  top: 10px;
  right: 12px;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 5px 8px;
  border-radius: 999px;
  background: rgb(26 29 44 / 64%);
  color: #fff;
  font-size: 0.65rem;
}

.detail-gallery__dots {
  position: absolute;
  right: 0;
  bottom: 10px;
  left: 0;
  display: flex;
  justify-content: center;
  gap: 5px;
}

.detail-gallery__dots button {
  width: 8px;
  height: 8px;
  padding: 0;
  border: 0;
  border-radius: 99px;
  background: rgb(255 255 255 / 55%);
}

.detail-gallery__dots button[aria-current='true'] {
  width: 19px;
  background: #fff;
}

.detail-layout {
  width: min(100%, 760px);
  margin: 0 auto;
  padding: 15px 12px 22px;
}

.detail-intro {
  margin-bottom: 17px;
}

.detail-intro__line {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.detail-intro__line ion-badge {
  padding: 5px 9px;
  border-radius: 999px;
  font-size: 0.61rem;
  font-weight: 750;
  text-transform: uppercase;
}

.detail-intro__time {
  display: flex;
  align-items: center;
  gap: 4px;
  color: var(--detail-muted);
  font-size: 0.62rem;
}

.detail-intro h1 {
  margin: 9px 0 11px;
  color: var(--detail-ink);
  font-size: clamp(1.05rem, 5vw, 1.35rem);
  font-weight: 780;
  line-height: 1.2;
  overflow-wrap: anywhere;
}

.detail-description {
  margin: 0;
  padding: 12px;
  border: 1px solid #eeedf5;
  border-radius: 12px;
  background: #fff;
  color: #555b70;
  font-size: 0.74rem;
  line-height: 1.55;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

.detail-section {
  margin-top: 17px;
}

.detail-section h2 {
  margin: 0;
  color: var(--detail-ink);
  font-size: 0.83rem;
  font-weight: 750;
}

.detail-section__heading {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 9px;
}

.detail-reference {
  color: var(--detail-primary);
  font-size: 0.61rem;
  font-weight: 700;
  white-space: nowrap;
}

.detail-facts {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 7px;
}

.detail-fact {
  display: flex;
  min-width: 0;
  min-height: 53px;
  align-items: center;
  gap: 9px;
  padding: 8px;
  border: 1px solid #eeedf5;
  border-radius: 11px;
  background: #fff;
}

.detail-fact--location {
  grid-column: 1 / -1;
}

.detail-fact__icon {
  display: grid;
  width: 32px;
  height: 32px;
  flex: 0 0 auto;
  place-items: center;
  border-radius: 8px;
  background: #eeefff;
  color: var(--detail-primary);
  font-size: 0.95rem;
}

.detail-fact__icon--pink {
  background: #ffe8ec;
  color: #df536a;
}

.detail-fact > span:last-child {
  display: grid;
  min-width: 0;
  gap: 3px;
}

.detail-fact small {
  color: var(--detail-muted);
  font-size: 0.58rem;
}

.detail-fact strong {
  color: #30354a;
  font-size: 0.68rem;
  font-weight: 700;
  line-height: 1.3;
  overflow-wrap: anywhere;
}

.detail-owner {
  padding: 10px;
  border: 1px solid #eeedf5;
  border-radius: 12px;
  background: #fff;
}

.detail-owner ion-select {
  --padding-start: 0;
  font-size: 0.75rem;
}

.detail-owner__buttons {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.detail-owner__buttons ion-button {
  margin: 0;
  font-size: 0.68rem;
}

.detail-history {
  margin-top: 15px;
  padding: 11px;
  border: 1px solid #eeedf5;
  border-radius: 11px;
  background: #fff;
}

.detail-history summary {
  color: var(--detail-ink);
  font-size: 0.72rem;
  font-weight: 700;
  cursor: pointer;
}

.detail-history__entry {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 9px;
  color: var(--detail-muted);
  font-size: 0.62rem;
}

.detail-footer {
  border-top: 1px solid #ecebf4;
  background: #fff;
}

.detail-footer__actions {
  display: grid;
  width: min(100%, 760px);
  gap: 5px;
  margin: 0 auto;
  padding: 7px 12px max(7px, env(safe-area-inset-bottom));
}

.detail-footer__actions ion-button {
  min-height: 38px;
  margin: 0;
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: none;
}

.detail-footer__discuss {
  --background: var(--detail-primary);
  --border-radius: 10px;
  --box-shadow: 0 3px 8px rgb(80 70 229 / 20%);
  --color: #fff;
}

.detail-footer__contact {
  --color: var(--detail-primary);
  --border-radius: 10px;
  --background: #eeefff;
}

.detail-state {
  display: flex;
  min-height: 45vh;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 9px;
  padding: 24px;
  color: var(--detail-muted);
  text-align: center;
}

.detail-state h1 {
  margin: 0;
  color: var(--detail-ink);
  font-size: 1.1rem;
}

.detail-state p {
  margin: 0;
  font-size: 0.78rem;
}

.detail-state--error {
  color: var(--detail-ink);
}

@media (min-width: 700px) {
  .detail-gallery {
    height: min(55vh, 480px);
  }

  .detail-layout {
    padding: 22px 20px 30px;
  }

  .detail-facts {
    gap: 10px;
  }
}
</style>
