<template>
  <ion-page class="publication-form-page">
    <ion-header class="publication-form-header">
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button default-href="/publications" text="" />
        </ion-buttons>
        <div class="publication-form-header__title">
          <div>
            <ion-title>{{ idEdition ? 'Modifier la publication' : 'Publier un objet' }}</ion-title>
            <p>
              {{ idEdition ? 'Mets à jour les informations' : 'Détails et photos de la création' }}
            </p>
          </div>
        </div>
      </ion-toolbar>
    </ion-header>

    <ion-content class="publication-form-content">
      <actualiser-contenu :actualiser="() => chargerReferentiels(true)" />
      <div class="publication-form">
        <ion-note v-if="erreurReferentiels" class="form-error" color="danger">
          {{ erreurReferentiels }}
        </ion-note>
        <div class="form-userbar">
          <div class="form-userbar__identity">
            <span class="form-userbar__avatar">
              <img
                v-if="profile?.photoUrl"
                :src="profile.photoUrl"
                :alt="`Photo de ${nomUtilisateur}`"
              />
              <ion-icon v-else :icon="personCircleOutline" aria-hidden="true" />
            </span>
            <span class="form-userbar__details">
              <small>Connecté en tant que</small>
              <strong>{{ nomUtilisateur }}</strong>
            </span>
          </div>
          <ion-button
            class="form-userbar__publications"
            fill="solid"
            @click="ionRouter.push('/mes-publications')"
          >
            <ion-icon slot="start" :icon="readerOutline" />
            <span>Mes publications</span>
            <ion-icon slot="end" :icon="chevronForwardOutline" />
          </ion-button>
        </div>

        <div v-if="idEdition && chargementEdition" class="form-edition-state">
          <ion-spinner name="dots" />
          <span>Vérification de la publication...</span>
        </div>
        <ion-note v-else-if="idEdition && erreurEdition" class="form-error" color="danger">
          {{ erreurEdition }}
        </ion-note>

        <form v-else-if="!idEdition || editionAutorisee" @submit.prevent="soumettre">
          <div v-if="!idEdition" class="form-status">
            <div class="form-status__heading">
              <span>STATUT DE LA DÉCLARATION <b>*</b></span>
              <span class="form-status__required">Champs obligatoires *</span>
            </div>
            <div class="form-status__choices">
              <button
                v-for="statut in statuts"
                :key="statut.code"
                type="button"
                class="form-status__choice"
                :class="{
                  'form-status__choice--selected': form.statut === statut.code,
                  'form-status__choice--found': statut.code === 'retrouve',
                }"
                :aria-pressed="form.statut === statut.code"
                @click="form.statut = statut.code"
              >
                <ion-icon
                  :icon="statut.code === 'perdu' ? alertCircleOutline : checkmarkCircleOutline"
                />
                Objet {{ statut.libelle }}
              </button>
            </div>
          </div>

          <section class="form-section">
            <h2 class="form-section__title">
              <ion-icon :icon="createOutline" />
              Description générale
            </h2>

            <label class="form-field">
              <span class="form-field__label">Objet <b>*</b></span>
              <ion-input
                v-model="form.objet"
                class="form-control"
                placeholder="Ex : Portefeuille noir"
                aria-label="Objet"
              />
              <ion-note v-if="tenteEnvoi && erreurs.objet" class="field-error" color="danger">
                {{ erreurs.objet }}
              </ion-note>
            </label>

            <div class="form-grid">
              <label class="form-field">
                <span class="form-field__label">Catégorie <b>*</b></span>
                <ion-select
                  v-model="form.categorieId"
                  class="form-control"
                  placeholder="Choisir"
                  aria-label="Catégorie"
                  interface="popover"
                >
                  <ion-select-option
                    v-for="categorie in categories"
                    :key="categorie.id"
                    :value="categorie.id"
                  >
                    {{ categorie.libelle }}
                  </ion-select-option>
                </ion-select>
                <ion-note
                  v-if="tenteEnvoi && erreurs.categorieId"
                  class="field-error"
                  color="danger"
                >
                  {{ erreurs.categorieId }}
                </ion-note>
              </label>

              <label class="form-field">
                <span class="form-field__label">Ville <b>*</b></span>
                <ion-select
                  v-model="form.villeId"
                  class="form-control"
                  placeholder="Choisir"
                  aria-label="Ville"
                  interface="popover"
                >
                  <ion-select-option v-for="ville in villes" :key="ville.id" :value="ville.id">
                    {{ ville.libelle }}
                  </ion-select-option>
                </ion-select>
                <ion-note v-if="tenteEnvoi && erreurs.villeId" class="field-error" color="danger">
                  {{ erreurs.villeId }}
                </ion-note>
              </label>
            </div>

            <label class="form-field">
              <span class="form-field__label">
                Description précise <span class="form-field__optional">Optionnel</span>
              </span>
              <ion-textarea
                v-model="form.description"
                class="form-control form-control--textarea"
                placeholder="Décris l'objet et les circonstances..."
                :rows="3"
                aria-label="Description précise"
              />
              <span class="form-field__hint">
                Ne révèle pas de codes secrets ou numéros de carte bancaire confidentiels.
              </span>
            </label>
          </section>

          <section class="form-section">
            <h2 class="form-section__title">
              <ion-icon :icon="locationOutline" />
              Quand et où ?
            </h2>

            <label class="form-field">
              <span class="form-field__label">Lieu précis <b>*</b></span>
              <ion-input
                v-model="form.localisation"
                class="form-control"
                placeholder="Ex : Arrêt de bus d'Andoharanofotsy"
                aria-label="Lieu précis"
              />
              <ion-note
                v-if="tenteEnvoi && erreurs.localisation"
                class="field-error"
                color="danger"
              >
                {{ erreurs.localisation }}
              </ion-note>
            </label>

            <label class="form-field">
              <span class="form-field__label">Date de l'événement <b>*</b></span>
              <ion-input
                v-model="form.dateTrouve"
                class="form-control"
                type="date"
                :max="aujourdhui"
                aria-label="Date de perte ou de découverte"
              />
              <ion-note v-if="tenteEnvoi && erreurs.dateTrouve" class="field-error" color="danger">
                {{ erreurs.dateTrouve }}
              </ion-note>
            </label>

            <label v-if="idEdition" class="form-field">
              <span class="form-field__label">Date de publication</span>
              <ion-input
                :value="datePublication"
                class="form-control"
                type="date"
                readonly
                aria-label="Date de publication"
              />
            </label>
          </section>

          <section class="form-section form-photos">
            <div class="form-photos__heading">
              <h2 class="form-section__title">
                <ion-icon :icon="imagesOutline" />
                Photos de l'objet
              </h2>
              <span class="form-photos__count"
                >{{ photos.length }}/{{ NOMBRE_MAX_PHOTOS }} photos</span
              >
            </div>
            <input
              ref="inputPhotos"
              class="photos__input"
              type="file"
              accept="image/*"
              multiple
              @change="surChangementPhotos"
            />
            <div class="form-photos__actions">
              <ion-button
                type="button"
                class="form-photos__button"
                fill="clear"
                :disabled="photos.length >= NOMBRE_MAX_PHOTOS"
                @click="surPrendrePhoto"
              >
                <ion-icon slot="start" :icon="cameraOutline" />
                Prendre photo
              </ion-button>
              <ion-button
                type="button"
                class="form-photos__button"
                fill="clear"
                :disabled="photos.length >= NOMBRE_MAX_PHOTOS"
                @click="ouvrirSelecteurPhotos"
              >
                <ion-icon slot="start" :icon="imagesOutline" />
                Ajouter ({{ photos.length }}/{{ NOMBRE_MAX_PHOTOS }})
              </ion-button>
            </div>
            <div class="form-photos__notice">
              <ion-icon :icon="informationCircleOutline" />
              <span>
                Les photos sont redimensionnées et compressées automatiquement. Taille totale
                maximale : 750 Ko.
              </span>
            </div>
            <ion-note v-if="erreurPhoto" class="field-error" color="danger">
              {{ erreurPhoto }}
            </ion-note>
            <div v-if="photos.length" class="photos__previews">
              <div
                v-for="(photo, index) in photos"
                :key="`${index}-${photo.slice(0, 32)}`"
                class="photo-preview"
              >
                <img :src="photo" :alt="`Photo ${index + 1} de la publication`" />
                <span class="photo-preview__name">Photo_0{{ index + 1 }}.jpg</span>
                <ion-button
                  type="button"
                  class="photo-preview__remove"
                  fill="clear"
                  size="small"
                  :aria-label="`Retirer la photo ${index + 1}`"
                  @click="retirerPhoto(index)"
                >
                  Retirer
                </ion-button>
              </div>
            </div>
          </section>

          <div class="form-publish-hint">
            <ion-icon :icon="shieldCheckmarkOutline" />
            <span>Votre annonce sera visible instantanément par la communauté.</span>
          </div>

          <ion-button
            type="submit"
            expand="block"
            class="form-submit"
            :disabled="enCours || Boolean(erreurReferentiels)"
          >
            <ion-icon slot="start" :icon="sendOutline" />
            {{
              enCours
                ? 'Enregistrement...'
                : idEdition
                  ? 'Enregistrer les modifications'
                  : "Publier l'objet"
            }}
          </ion-button>
          <p class="form-terms">
            En publiant, vous acceptez les conditions de signalement responsable.
          </p>
        </form>
      </div>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { useRoute } from 'vue-router';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonNote,
  IonPage,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonTextarea,
  IonTitle,
  IonToolbar,
  onIonViewWillEnter,
  useIonRouter,
} from '@ionic/vue';
import {
  alertCircleOutline,
  cameraOutline,
  checkmarkCircleOutline,
  chevronForwardOutline,
  createOutline,
  imagesOutline,
  informationCircleOutline,
  locationOutline,
  personCircleOutline,
  readerOutline,
  sendOutline,
  shieldCheckmarkOutline,
} from 'ionicons/icons';
import ActualiserContenu from '@/components/ActualiserContenu.vue';
import { useAuth } from '@/composables/useAuth';
import { useReferentiels } from '@/composables/usePublications';
import type { StatutType } from '@/models/statut.model';
import { NOMBRE_MAX_PHOTOS, validerPhoto } from '@/services/storageService';
import { compresserEtConvertirEnBase64, validerTaillePhotosBase64 } from '@/services/photoService';
import {
  creerPublicationAvecHistorique,
  getPublication,
  modifierPublication,
  ouvrirCameraTelephone,
} from '@/services/publicationService';
import { getStatuts } from '@/services/statutService';
import { aujourdhuiLocal, dateVersInput, inputVersDate } from '@/utils/date';
import { afficherToastErreur } from '@/utils/notifications';

const route = useRoute();
const ionRouter = useIonRouter();
const { user, profile } = useAuth();
const { categories, villes, erreurReferentiels, chargerReferentiels } = useReferentiels();
const statuts = getStatuts();

const idEdition = computed(() => {
  const valeur = route.params.id;
  return typeof valeur === 'string' && valeur ? valeur : null;
});
const aujourdhui = ref(aujourdhuiLocal());
const datePublication = ref('');
const chargementEdition = ref(false);
const editionAutorisee = ref(false);
const erreurEdition = ref('');
const nomUtilisateur = computed(
  () => profile.value?.nom || user.value?.displayName || user.value?.email || 'Utilisateur',
);

const form = reactive({
  objet: '',
  description: '',
  categorieId: '',
  villeId: '',
  localisation: '',
  dateTrouve: aujourdhuiLocal(),
  statut: 'perdu' as StatutType,
});
const tenteEnvoi = ref(false);
const enCours = ref(false);
const inputPhotos = ref<HTMLInputElement | null>(null);
const photos = ref<string[]>([]);
const erreurPhoto = ref('');

function ouvrirSelecteurPhotos(): void {
  inputPhotos.value?.click();
}

async function surChangementPhotos(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  const fichiers = Array.from(input.files ?? []);
  input.value = '';
  await traiterPhotos(fichiers);
}

async function surPrendrePhoto(): Promise<void> {
  erreurPhoto.value = '';
  try {
    const fichier = await ouvrirCameraTelephone();
    if (fichier) await traiterPhotos([fichier], true);
  } catch (e) {
    erreurPhoto.value =
      e instanceof Error ? e.message : 'Impossible de prendre une photo avec la caméra.';
  }
}

async function traiterPhotos(fichiers: File[], ajouter = false): Promise<void> {
  erreurPhoto.value = '';

  if (!fichiers.length) return;
  const nombreFinal = ajouter ? photos.value.length + fichiers.length : fichiers.length;
  if (nombreFinal > NOMBRE_MAX_PHOTOS) {
    erreurPhoto.value = `Tu peux ajouter au maximum ${NOMBRE_MAX_PHOTOS} photos.`;
    return;
  }

  try {
    for (const fichier of fichiers) {
      const erreur = validerPhoto(fichier);
      if (erreur) throw new Error(erreur);
    }

    const photosCompressees = await Promise.all(fichiers.map(compresserEtConvertirEnBase64));
    const photosFinales = ajouter ? [...photos.value, ...photosCompressees] : photosCompressees;
    validerTaillePhotosBase64(photosFinales);
    photos.value = photosFinales;
  } catch (e) {
    erreurPhoto.value =
      e instanceof Error ? e.message : 'Impossible de traiter les photos sélectionnées.';
  }
}

function retirerPhoto(index: number): void {
  photos.value.splice(index, 1);
  erreurPhoto.value = '';
}

const erreurs = computed(() => ({
  objet: form.objet.trim() ? '' : "Le titre de l'objet est obligatoire",
  categorieId: form.categorieId ? '' : 'Choisis une catégorie',
  villeId: form.villeId ? '' : 'Choisis une ville',
  localisation: form.localisation.trim() ? '' : 'La localisation est obligatoire',
  dateTrouve: form.dateTrouve ? '' : 'La date est obligatoire',
}));
const valide = computed(() => Object.values(erreurs.value).every((message) => !message));

onIonViewWillEnter(async () => {
  tenteEnvoi.value = false;
  aujourdhui.value = aujourdhuiLocal();
  editionAutorisee.value = false;
  erreurEdition.value = '';
  chargementEdition.value = Boolean(idEdition.value);
  await chargerReferentiels();

  if (!idEdition.value) {
    chargementEdition.value = false;
    Object.assign(form, {
      objet: '',
      description: '',
      categorieId: '',
      villeId: '',
      localisation: '',
      dateTrouve: aujourdhui.value,
      statut: 'perdu' as StatutType,
    });
    photos.value = [];
    erreurPhoto.value = '';
    return;
  }

  chargementEdition.value = true;
  try {
    const publication = await getPublication(idEdition.value);
    if (!publication || publication.auteurId !== user.value?.uid) {
      erreurEdition.value = "Tu ne peux pas modifier la publication d'un autre utilisateur.";
      return;
    }

    Object.assign(form, {
      objet: publication.objet,
      description: publication.description,
      categorieId: publication.categorieId,
      villeId: publication.villeId,
      localisation: publication.localisation,
      dateTrouve: dateVersInput(publication.dateTrouve),
    });
    photos.value = [...publication.photoUrls];
    erreurPhoto.value = '';
    datePublication.value = dateVersInput(publication.datePublication);
    editionAutorisee.value = true;
  } catch (e) {
    console.error(e);
    erreurEdition.value = 'Impossible de vérifier cette publication.';
  } finally {
    chargementEdition.value = false;
  }
});

async function soumettre(): Promise<void> {
  tenteEnvoi.value = true;
  if (!valide.value || !user.value) return;

  enCours.value = true;
  try {
    const donnees = {
      objet: form.objet.trim(),
      description: form.description.trim(),
      categorieId: form.categorieId,
      villeId: form.villeId,
      localisation: form.localisation.trim(),
      dateTrouve: inputVersDate(form.dateTrouve),
      photoUrls: photos.value,
    };

    let id: string;
    if (idEdition.value) {
      const publication = await getPublication(idEdition.value);
      if (!publication || publication.auteurId !== user.value.uid) {
        throw new Error("Tu ne peux pas modifier la publication d'un autre utilisateur.");
      }
      id = idEdition.value;
      await modifierPublication(id, donnees);
    } else {
      // Le statut et son premier mouvement sont écrits dans le même batch Firestore.
      id = await creerPublicationAvecHistorique(user.value.uid, donnees, form.statut);
    }

    ionRouter.replace(`/publication/${id}`);
  } catch (e) {
    console.error(e);
    await afficherToastErreur("Erreur lors de l'enregistrement");
  } finally {
    enCours.value = false;
  }
}
</script>

<style scoped>
.publication-form-page {
  --form-primary: #5046e5;
  --form-ink: #20233a;
  --form-muted: #73788d;
  --form-background: #f7f7fc;
  --form-surface: #fff;
}

.publication-form-header ion-toolbar {
  --background: var(--form-background);
  --min-height: 66px;
  --padding-start: 10px;
  --padding-end: 10px;
}

.publication-form-header__title {
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.publication-form-header__title ion-title {
  padding: 0;
  color: var(--form-ink);
  font-size: 0.94rem;
  font-weight: 750;
  text-align: center;
}

.publication-form-header__title p {
  margin: 3px 0 0;
  color: var(--form-muted);
  font-size: 0.68rem;
  text-align: center;
}

.publication-form-step {
  flex: 0 0 auto;
  padding: 4px 7px;
  border-radius: 999px;
  background: #e8e7ff;
  color: var(--form-primary);
  font-size: 0.58rem;
  font-weight: 750;
}

.publication-form-header__profile {
  --color: var(--form-primary);
  margin: 0;
  font-size: 1.65rem;
}

.publication-form-content {
  --background: var(--form-background);
}

.publication-form {
  width: min(100%, 620px);
  margin: 0 auto;
  padding: clamp(20px, 4vh, 30px) 14px calc(22px + env(safe-area-inset-bottom));
}

.form-error {
  display: block;
  margin-bottom: 10px;
}

.form-userbar {
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
  padding: 10px 12px;
  border: 1px solid #e8e8f4;
  border-radius: 15px;
  background: var(--form-surface);
  box-shadow: 0 3px 12px rgb(35 39 70 / 4%);
}

.form-userbar__identity {
  display: flex;
  min-width: 0;
  flex: 1 1 auto;
  align-items: center;
  gap: 10px;
}

.form-userbar__avatar {
  display: grid;
  width: 42px;
  height: 42px;
  flex: 0 0 42px;
  place-items: center;
  overflow: hidden;
  border: 2px solid #e8e7ff;
  border-radius: 50%;
  background: #f0efff;
  color: var(--form-primary);
}

.form-userbar__avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.form-userbar__avatar ion-icon {
  font-size: 1.5rem;
}

.form-userbar__details {
  display: grid;
  min-width: 0;
  gap: 2px;
}

.form-userbar__details small {
  color: var(--form-muted);
  font-size: 0.65rem;
}

.form-userbar__details strong {
  overflow: hidden;
  color: var(--form-ink);
  font-size: 0.84rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.form-userbar__publications {
  min-height: 42px;
  flex: 0 0 auto;
  margin: 0;
  --background: #eeedff;
  --background-activated: #e2e0ff;
  --border-radius: 11px;
  --box-shadow: none;
  --color: var(--form-primary);
  font-size: 0.7rem;
  font-weight: 700;
  text-transform: none;
}

.form-userbar__publications ion-icon {
  font-size: 0.95rem;
}

.form-status {
  margin-bottom: 13px;
}

.form-status__heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin: 0 2px 7px;
  color: #555a70;
  font-size: 0.62rem;
  font-weight: 750;
  letter-spacing: 0.015em;
}

.form-status__heading b,
.form-field__label b {
  color: var(--form-primary);
}

.form-status__required {
  padding: 3px 7px;
  border-radius: 999px;
  background: #eeedff;
  color: #5e59b9;
  font-size: 0.56rem;
  font-weight: 650;
  white-space: nowrap;
}

.form-status__choices {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  padding: 5px;
  border-radius: 15px;
  background: #e9eaff;
}

.form-status__choice {
  display: flex;
  min-height: 39px;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 5px 8px;
  border: 1px solid transparent;
  border-radius: 11px;
  background: transparent;
  color: #555a70;
  font: inherit;
  font-size: 0.72rem;
  font-weight: 700;
}

.form-status__choice ion-icon {
  font-size: 0.95rem;
}

.form-status__choice--selected {
  border-color: #e5e3ff;
  background: #fff;
  color: #d93050;
  box-shadow: 0 2px 8px rgb(34 38 68 / 6%);
}

.form-status__choice--found.form-status__choice--selected {
  color: #31875d;
}

.form-status__choice:last-child:nth-child(3) {
  grid-column: 1 / -1;
}

.form-section {
  display: grid;
  gap: 12px;
  margin: 0 0 13px;
  padding: 15px 13px;
  border: 1px solid #eeeff6;
  border-radius: 17px;
  background: var(--form-surface);
  box-shadow: 0 3px 12px rgb(35 39 70 / 3%);
}

.form-section__title {
  display: flex;
  align-items: center;
  gap: 7px;
  margin: 0;
  color: var(--form-ink);
  font-size: 0.88rem;
  font-weight: 750;
}

.form-section__title ion-icon {
  color: var(--form-primary);
  font-size: 1rem;
}

.form-field {
  display: grid;
  min-width: 0;
  gap: 5px;
}

.form-field__label {
  display: flex;
  align-items: center;
  gap: 2px;
  color: #3a3e52;
  font-size: 0.68rem;
  font-weight: 700;
}

.form-field__optional {
  margin-left: auto;
  color: var(--form-muted);
  font-size: 0.62rem;
  font-weight: 500;
}

.form-control {
  min-height: 39px;
  --background: #f0f1ff;
  --border-radius: 10px;
  --padding-start: 11px;
  --padding-end: 11px;
  --placeholder-color: #777c90;
  --placeholder-opacity: 0.85;
  --color: #34384d;
  font-size: 0.76rem;
}

.form-control--textarea {
  min-height: 92px;
  --padding-top: 9px;
  --padding-bottom: 9px;
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 9px;
}

.form-field__hint {
  color: var(--form-muted);
  font-size: 0.62rem;
  line-height: 1.35;
}

.field-error {
  display: block;
  font-size: 0.66rem;
}

.form-photos {
  gap: 10px;
}

.form-photos__heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.form-photos__count {
  padding: 4px 8px;
  border-radius: 999px;
  background: #e8e7ff;
  color: #5148dc;
  font-size: 0.62rem;
  font-weight: 750;
  white-space: nowrap;
}

.photos__input {
  display: none;
}

.form-photos__actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.form-photos__button {
  min-height: 38px;
  margin: 0;
  --background: #e9eaff;
  --background-activated: #dcdcff;
  --border-radius: 10px;
  --color: #4842c8;
  font-size: 0.68rem;
  font-weight: 700;
  text-transform: none;
}

.form-photos__button ion-icon {
  font-size: 0.9rem;
}

.form-photos__notice {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  padding: 9px;
  border-radius: 11px;
  background: #f0f1ff;
  color: #555a70;
  font-size: 0.66rem;
  line-height: 1.4;
}

.form-photos__notice ion-icon {
  flex: 0 0 auto;
  margin-top: 1px;
  color: #635cf0;
  font-size: 0.95rem;
}

.photos__previews {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.photo-preview {
  position: relative;
  overflow: hidden;
  min-width: 0;
  height: 112px;
  border-radius: 11px;
  background: #e9eaf1;
}

.photo-preview img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.photo-preview__name {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  overflow: hidden;
  padding: 5px 7px;
  background: linear-gradient(transparent, rgb(20 22 32 / 72%));
  color: #fff;
  font-size: 0.61rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.photo-preview__remove {
  position: absolute;
  top: 4px;
  right: 4px;
  min-height: 24px;
  margin: 0;
  --background: rgb(255 255 255 / 92%);
  --border-radius: 999px;
  --color: #d33f50;
  font-size: 0.58rem;
  font-weight: 700;
  text-transform: none;
}

.form-publish-hint {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 2px 4px 12px;
  color: #555a70;
  font-size: 0.68rem;
  line-height: 1.35;
}

.form-publish-hint ion-icon {
  flex: 0 0 auto;
  color: var(--form-primary);
  font-size: 1rem;
}

.form-submit {
  min-height: 48px;
  margin: 0;
  --background: var(--form-primary);
  --background-activated: #4238ce;
  --border-radius: 12px;
  --box-shadow: 0 5px 12px rgb(80 70 229 / 20%);
  font-size: 0.8rem;
  font-weight: 750;
  text-transform: none;
}

.form-submit ion-icon {
  font-size: 0.95rem;
}

.form-terms {
  max-width: 340px;
  margin: 9px auto 0;
  color: #666b7d;
  font-size: 0.59rem;
  line-height: 1.4;
  text-align: center;
}

@media (min-width: 600px) {
  .publication-form {
    padding-top: clamp(24px, 4vh, 36px);
  }

  .form-section {
    gap: 15px;
    padding: 18px;
  }

  .photo-preview {
    height: 170px;
  }
}

@media (max-width: 380px) {
  .form-userbar {
    gap: 6px;
    padding: 9px;
  }

  .form-userbar__identity {
    gap: 7px;
  }

  .form-userbar__avatar {
    width: 38px;
    height: 38px;
    flex-basis: 38px;
  }

  .form-userbar__details strong {
    font-size: 0.76rem;
  }

  .form-userbar__publications {
    min-height: 42px;
    font-size: 0.62rem;
  }

  .form-userbar__publications ion-icon[slot='end'] {
    display: none;
  }
}
</style>
