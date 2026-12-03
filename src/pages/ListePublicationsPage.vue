<template>
  <ion-page class="feed-page">
    <ion-content class="feed-content">
      <actualiser-contenu :actualiser="actualiser" />
      <div class="feed-content__inner">
        <ChampRecherche v-model="texteRecherche" class="feed-search" />

        <div class="feed-filters">
          <div class="feed-filters__cities" aria-label="Filtrer par ville">
            <span class="feed-filters__label"><ion-icon :icon="locationOutline" /> Ville :</span>
            <button
              type="button"
              class="filter-chip"
              :class="{ 'filter-chip--active': !villeSelectionnee }"
              @click="villeSelectionnee = ''"
            >
              Toutes
            </button>
            <button
              type="button"
              v-for="ville in villesVisibles"
              :key="ville.id"
              class="filter-chip"
              :class="{ 'filter-chip--active': villeSelectionnee === ville.id }"
              @click="villeSelectionnee = ville.id"
            >
              {{ ville.libelle }}
            </button>
            <button
              type="button"
              v-if="villes.length > villesVisibles.length"
              class="filter-chip filter-chip--more"
              aria-label="Effacer le filtre de ville"
              @click="villeSelectionnee = ''"
            >
              <ion-icon :icon="swapHorizontalOutline" />
            </button>
          </div>

          <div class="feed-categories">
            <div class="feed-categories__heading">
              <span>Catégories</span>
              <button
                type="button"
                class="feed-categories__toggle"
                aria-controls="feed-category-grid"
                :aria-expanded="categoriesOuvertes"
                @click="categoriesOuvertes = !categoriesOuvertes"
              >
                {{ categoriesOuvertes ? 'Masquer' : 'Afficher' }}
                <ion-icon :icon="chevronDownOutline" :class="{ 'is-open': categoriesOuvertes }" />
              </button>
            </div>
            <div v-if="categoriesOuvertes" id="feed-category-grid" class="feed-categories__grid">
              <button
                type="button"
                class="category-chip"
                :class="{ 'category-chip--active': !categorieSelectionnee }"
                @click="categorieSelectionnee = ''"
              >
                Toutes
              </button>
              <button
                v-for="categorie in categories"
                :key="categorie.id"
                type="button"
                class="category-chip"
                :class="{ 'category-chip--active': categorieSelectionnee === categorie.id }"
                @click="categorieSelectionnee = categorie.id"
              >
                {{ categorie.libelle }}
              </button>
            </div>
          </div>
        </div>

        <ion-note v-if="erreurReferentiels || erreur" color="danger" class="feed-error">
          {{ erreur || erreurReferentiels }}
        </ion-note>

        <div v-if="chargement" class="feed-loading">
          <ion-spinner />
          <span>Chargement des publications…</span>
        </div>

        <template v-else-if="!erreurReferentiels && !erreur">
          <div class="feed-section-heading">
            <h1>Publications récentes</h1>
            <span class="feed-count">{{ publicationsFiltrees.length }}</span>
          </div>

          <div v-if="!publicationsFiltrees.length" class="feed-empty">
            <p>
              {{
                texteRecherche || publications.length
                  ? 'Aucune publication pour ces filtres.'
                  : 'Aucune publication pour le moment.'
              }}
            </p>
            <ion-button @click="allerPublier">Publier un objet</ion-button>
          </div>

          <div class="publication-cards">
            <publication-card
              v-for="publication in publicationsFiltrees"
              :key="publication.id"
              :publication="publication"
              :categorie="libelleCategorie(publication.categorieId)"
              :ville="libelleVille(publication.villeId)"
              @ouvrir="ouvrir"
              @discuter="discuter"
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
  IonButton,
  IonContent,
  IonIcon,
  IonNote,
  IonPage,
  IonSpinner,
  onIonViewWillEnter,
  useIonRouter,
} from '@ionic/vue';
import { chevronDownOutline, locationOutline, swapHorizontalOutline } from 'ionicons/icons';
import ChampRecherche from '@/components/ChampRecherche.vue';
import ActualiserContenu from '@/components/ActualiserContenu.vue';
import PublicationCard from '@/components/PublicationCard.vue';
import { useReferentiels } from '@/composables/usePublications';
import { useAuth } from '@/composables/useAuth';
import type { Publication } from '@/models/publication.model';
import { creerOuRecupererConversation } from '@/services/messageService';
import { getPublicationsRecentes } from '@/services/publicationService';
import { LIMITES } from '@/utils/constantes';
import { afficherToastErreur } from '@/utils/notifications';

const ionRouter = useIonRouter();
const { user } = useAuth();
const {
  categories,
  villes,
  chargerReferentiels,
  erreurReferentiels,
  libelleCategorie,
  libelleVille,
} = useReferentiels();

const publications = ref<Publication[]>([]);
const chargement = ref(true);
const erreur = ref('');
const texteRecherche = ref('');
const villeSelectionnee = ref('');
const categorieSelectionnee = ref('');
const categoriesOuvertes = ref(false);
const villesVisibles = computed(() => villes.value.slice(0, 3));
const publicationsFiltrees = computed(() =>
  publications.value.filter((publication) => {
    const recherche = texteRecherche.value.trim().toLocaleLowerCase();
    const correspondAuTexte =
      !recherche ||
      publication.objet.toLocaleLowerCase().includes(recherche) ||
      publication.description.toLocaleLowerCase().includes(recherche);

    return (
      correspondAuTexte &&
      (!villeSelectionnee.value || publication.villeId === villeSelectionnee.value) &&
      (!categorieSelectionnee.value || publication.categorieId === categorieSelectionnee.value)
    );
  }),
);

function ouvrir(id: string): void {
  ionRouter.push(`/publication/${id}`);
}

async function discuter(publication: Publication): Promise<void> {
  if (!user.value) {
    ionRouter.push(`/connexion?redirect=${encodeURIComponent(`/publication/${publication.id}`)}`);
    return;
  }
  if (publication.auteurId === user.value.uid) return;

  try {
    const conversationId = await creerOuRecupererConversation(
      publication.id,
      publication.auteurId,
      user.value.uid,
    );
    ionRouter.push(`/discussion/${conversationId}`);
  } catch (e) {
    console.error(e);
    await afficherToastErreur('Impossible de démarrer la conversation.');
  }
}

function allerPublier(): void {
  ionRouter.push('/publier');
}

async function charger(afficherIndicateur = true): Promise<void> {
  if (afficherIndicateur) chargement.value = true;
  erreur.value = '';
  try {
    publications.value = await getPublicationsRecentes(LIMITES.listePublications);
  } catch (e) {
    console.error(e);
    erreur.value = 'Impossible de charger les publications.';
  } finally {
    if (afficherIndicateur) chargement.value = false;
  }
}

async function actualiser(): Promise<void> {
  await charger(false);
}

onIonViewWillEnter(async () => {
  await chargerReferentiels();
  await charger();
});
</script>

<style scoped>
.feed-page {
  --feed-primary: #5046e5;
  --feed-ink: #171a2c;
  --feed-muted: #72778c;
  --feed-surface: #fff;
  --feed-background: #f7f7fc;
  background: var(--feed-background);
}

.feed-search :deep(ion-searchbar) {
  padding: 0;
  --background: #fff;
  --border-radius: 12px;
  --box-shadow: 0 2px 8px rgb(23 26 44 / 6%);
}

.feed-filters {
  display: grid;
  gap: 12px;
  margin: 10px 0 16px;
}

.feed-filters__cities {
  display: flex;
  align-items: center;
  gap: 6px;
  overflow-x: auto;
  scrollbar-width: none;
}

.feed-filters__cities::-webkit-scrollbar {
  display: none;
}

.feed-filters__label {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 3px;
  color: var(--feed-muted);
  font-size: 0.75rem;
  font-weight: 600;
}

.feed-filters__label ion-icon {
  color: #7e82f1;
  font-size: 1rem;
}

.filter-chip,
.category-chip {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  min-height: 29px;
  padding: 0 11px;
  border: 0;
  border-radius: 999px;
  background: #f0f1fa;
  color: #555b70;
  font: inherit;
  font-size: 0.72rem;
  font-weight: 600;
}

.filter-chip {
  white-space: nowrap;
}

.filter-chip--active {
  background: #5550e8;
  color: #fff;
}

.filter-chip--more {
  width: 30px;
  padding: 0;
  color: var(--feed-primary);
}

.feed-categories__heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: var(--feed-ink);
  font-size: 0.8rem;
  font-weight: 700;
}

.feed-categories__toggle {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px;
  border: 0;
  background: transparent;
  color: var(--feed-primary);
  font: inherit;
  font-size: 0.72rem;
  font-weight: 650;
}

.feed-categories__toggle ion-icon {
  transition: transform 160ms ease;
}

.feed-categories__toggle ion-icon.is-open {
  transform: rotate(180deg);
}

.feed-categories__grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 112px), 1fr));
  gap: 7px;
  margin-top: 8px;
}

.category-chip {
  min-height: 35px;
  padding: 5px 10px;
  background: #f0f1fa;
  color: #34384b;
  line-height: 1.2;
}

.category-chip--active {
  background: var(--feed-ink);
  color: #fff;
}

.feed-content {
  --background: var(--feed-background);
}

.feed-content__inner {
  max-width: 1100px;
  margin: 0 auto;
  padding: 12px 14px 20px;
}

.feed-section-heading {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 3px 2px 11px;
}

.feed-section-heading h1 {
  margin: 0;
  color: var(--feed-ink);
  font-size: 1.02rem;
  font-weight: 750;
  letter-spacing: -0.02em;
}

.feed-count {
  display: inline-flex;
  min-width: 20px;
  height: 20px;
  align-items: center;
  justify-content: center;
  border-radius: 999px;
  background: #e8e7ff;
  color: var(--feed-primary);
  font-size: 0.68rem;
  font-weight: 700;
}

.feed-live {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-left: auto;
  color: #42475b;
  font-size: 0.7rem;
  font-weight: 600;
}

.feed-live > span {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #5750e8;
}

.feed-loading,
.feed-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 36px 16px;
  color: var(--feed-muted);
  text-align: center;
}

.feed-empty p {
  margin: 0;
}

.feed-error {
  display: block;
  padding: 12px 0;
}

@media (min-width: 720px) {
  .feed-content__inner {
    padding-top: 18px;
  }
}
</style>
