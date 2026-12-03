<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { IonButton, IonCard, IonIcon } from '@ionic/vue';
import {
  arrowForwardOutline,
  chatbubbleEllipsesOutline,
  imagesOutline,
  locationOutline,
  timeOutline,
} from 'ionicons/icons';
import { useAuth } from '@/composables/useAuth';
import type { Publication } from '@/models/publication.model';
import type { Utilisateur } from '@/models/utilisateur.model';
import { getUtilisateur } from '@/services/utilisateurService';
import { formaterDate } from '@/utils/date';
import BadgeStatut from './BadgeStatut.vue';

const props = defineProps<{ publication: Publication; categorie: string; ville: string }>();
const { user } = useAuth();
const nomAuteur = ref('Utilisateur FindIt');
const peutDiscuter = computed(() => user.value?.uid !== props.publication.auteurId);
const initialesAuteur = computed(() =>
  nomAuteur.value
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((partie) => partie.charAt(0).toUpperCase())
    .join(''),
);
const emit = defineEmits<{
  ouvrir: [id: string];
  discuter: [publication: Publication];
}>();

const profilsAuteurs = new Map<string, Promise<Utilisateur | null>>();

async function chargerProfilAuteur(auteurId: string): Promise<Utilisateur | null> {
  let profil = profilsAuteurs.get(auteurId);
  if (!profil) {
    profil = getUtilisateur(auteurId);
    profilsAuteurs.set(auteurId, profil);
  }

  try {
    return await profil;
  } catch (e) {
    if (profilsAuteurs.get(auteurId) === profil) profilsAuteurs.delete(auteurId);
    throw e;
  }
}

watch(
  [() => props.publication.auteurId, () => user.value?.uid],
  async ([auteurId, utilisateurConnecteId]) => {
    nomAuteur.value = 'Utilisateur FindIt';
    if (!auteurId || !utilisateurConnecteId) return;

    try {
      const auteur = await chargerProfilAuteur(auteurId);
      if (props.publication.auteurId === auteurId && user.value?.uid === utilisateurConnecteId) {
        nomAuteur.value = auteur?.nom.trim() || 'Utilisateur FindIt';
      }
    } catch (e) {
      console.error(`Impossible de charger le profil de l’auteur ${auteurId}.`, e);
      if (props.publication.auteurId === auteurId && user.value?.uid === utilisateurConnecteId) {
        nomAuteur.value = 'Profil indisponible';
      }
    }
  },
  { immediate: true },
);
</script>

<template>
  <ion-card
    class="publication-card"
    button
    :aria-label="`Voir la publication : ${publication.objet}, publiée par ${nomAuteur}`"
    @click="emit('ouvrir', publication.id)"
  >
    <div class="publication-card__header">
      <div class="publication-card__avatar" aria-hidden="true">
        {{ initialesAuteur || '?' }}
      </div>
      <div class="publication-card__author">
        <strong>{{ nomAuteur }}</strong>
        <span
          ><ion-icon :icon="timeOutline" /> {{ formaterDate(publication.datePublication) }}</span
        >
      </div>
      <badge-statut :statut="publication.statut" />
    </div>

    <div class="publication-card__visual">
      <img
        v-if="publication.photoUrls.length"
        class="publication-card__image"
        :src="publication.photoUrls[0]"
        :alt="publication.objet"
        loading="lazy"
      />
      <div v-else class="publication-card__image publication-card__image--vide">
        <ion-icon :icon="imagesOutline" />
        <span>Pas de photo</span>
      </div>
      <span v-if="publication.photoUrls.length" class="publication-card__photo-count">
        <ion-icon :icon="imagesOutline" />
        {{ publication.photoUrls.length }} photo{{ publication.photoUrls.length > 1 ? 's' : '' }}
      </span>
    </div>

    <div class="publication-card__body">
      <div class="publication-card__tags">
        <span class="publication-card__category">{{ categorie }}</span>
        <span class="publication-card__location">
          <ion-icon :icon="locationOutline" />
          {{ ville }}
        </span>
      </div>
      <h2>{{ publication.objet }}</h2>
      <p v-if="publication.description">{{ publication.description }}</p>
      <span class="publication-card__detail">
        Voir le détail <ion-icon :icon="arrowForwardOutline" />
      </span>
      <ion-button
        v-if="peutDiscuter"
        class="publication-card__discuss"
        fill="outline"
        size="small"
        @click.stop="emit('discuter', publication)"
      >
        <ion-icon slot="start" :icon="chatbubbleEllipsesOutline" />
        Discuter
      </ion-button>
    </div>
  </ion-card>
</template>

<style scoped>
.publication-card {
  display: flex;
  width: 100%;
  height: 100%;
  flex-direction: column;
  overflow: hidden;
  margin: 0;
  border-radius: 17px;
  background: #fff;
  box-shadow: 0 5px 20px rgb(34 38 68 / 7%);
}

.publication-card__header {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 60px;
  padding: 10px 13px;
}

.publication-card__avatar {
  display: grid;
  width: 39px;
  height: 39px;
  flex: 0 0 auto;
  place-items: center;
  border: 2px solid #e1dfff;
  border-radius: 50%;
  background: #f0efff;
  color: #5148dc;
  font-size: 1rem;
  font-weight: 750;
}

.publication-card__author {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 3px;
  color: #202338;
  font-size: 0.8rem;
}

.publication-card__author > span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: #777b8d;
  font-size: 0.7rem;
}

.publication-card__author ion-icon {
  font-size: 0.8rem;
}

.publication-card__visual {
  position: relative;
  overflow: hidden;
  aspect-ratio: 16 / 10;
  background: #efeff5;
}

.publication-card__image {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.publication-card__image--vide {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: #777b8d;
  font-size: 0.9rem;
}

.publication-card__image--vide ion-icon {
  font-size: 1.4rem;
}

.publication-card__photo-count {
  position: absolute;
  top: 12px;
  right: 12px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 9px;
  border-radius: 999px;
  background: rgb(25 28 43 / 72%);
  color: #fff;
  font-size: 0.7rem;
  font-weight: 600;
}

.publication-card__photo-count ion-icon {
  font-size: 0.85rem;
}

.publication-card__body {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  padding: 11px 14px 14px;
}

.publication-card__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 7px;
}

.publication-card__category,
.publication-card__location {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 23px;
  padding: 2px 9px;
  border-radius: 999px;
  background: #efefff;
  color: #5149c9;
  font-size: 0.68rem;
  font-weight: 650;
}

.publication-card__location {
  background: #f2f3f8;
  color: #4b5063;
}

.publication-card__location ion-icon {
  color: #e24c78;
  font-size: 0.8rem;
}

.publication-card__body h2 {
  margin: 0;
  color: #1d2032;
  font-size: 1rem;
  font-weight: 750;
  line-height: 1.35;
}

.publication-card__body p {
  display: -webkit-box;
  overflow: hidden;
  margin: 5px 0;
  color: #555a6d;
  font-size: 0.83rem;
  line-height: 1.4;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.publication-card__detail {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-top: auto;
  padding-top: 7px;
  color: #5148dc;
  font-size: 0.76rem;
  font-weight: 700;
}

.publication-card__detail ion-icon {
  font-size: 0.9rem;
}

.publication-card__discuss {
  min-height: 34px;
  margin: 10px 0 0;
  --border-color: #d8d6ff;
  --border-radius: 9px;
  --color: #5148dc;
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: none;
}

.publication-card__discuss ion-icon {
  font-size: 0.9rem;
}
</style>
