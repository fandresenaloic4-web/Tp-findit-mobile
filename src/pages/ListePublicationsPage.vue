<template>
  <ion-page class="feed-page">
    <ion-header class="feed-header">
      <ion-toolbar>
        <div class="feed-header__bar">
          <div class="feed-brand"><span>Find</span>It <span class="feed-brand__slash">/</span></div>
          <span class="feed-header__title">Publications</span>
          
          <ion-button class="feed-header__publish" @click="allerPublier">
            <ion-icon :icon="addOutline" />
            <span>Publier</span>
          </ion-button>
          <ion-button
            class="feed-header__profile"
            fill="clear"
            :aria-label="`Profil de ${nomUtilisateur}`"
            @click="allerProfil"
          >
            <ion-icon :icon="personCircleOutline" />
            <span>{{ nomUtilisateur }}</span>
          </ion-button>
          <ion-button
            v-if="user"
            class="feed-header__logout"
            fill="clear"
            aria-label="Se déconnecter"
            @click="deconnecter"
          >
            <ion-icon :icon="logOutOutline" />
          </ion-button>
        </div>
      </ion-toolbar>

      <div class="feed-filters">
        <div class="feed-filters__cities" aria-label="Filtrer par ville">
          <span class="feed-filters__label"><ion-icon :icon="locationOutline" /> Ville :</span>
          <button
            class="filter-chip"
            :class="{ 'filter-chip--active': !villeSelectionnee }"
            @click="villeSelectionnee = ''"
          >
            Toutes
          </button>
          <button
            v-for="ville in villesVisibles"
            :key="ville.id"
            class="filter-chip"
            :class="{ 'filter-chip--active': villeSelectionnee === ville.id }"
            @click="villeSelectionnee = ville.id"
          >
            {{ ville.libelle }}
          </button>
          <button
            v-if="villes.length > villesVisibles.length"
            class="filter-chip filter-chip--more"
            aria-label="Effacer le filtre de ville"
            @click="villeSelectionnee = ''"
          >
            <ion-icon :icon="swapHorizontalOutline" />
          </button>
        </div>
        <div class="feed-filters__categories" aria-label="Filtrer par catégorie">
          <button
            class="category-chip"
            :class="{ 'category-chip--active': !categorieSelectionnee }"
            @click="categorieSelectionnee = ''"
          >
            Toutes
          </button>
          <button
            v-for="categorie in categories"
            :key="categorie.id"
            class="category-chip"
            :class="{ 'category-chip--active': categorieSelectionnee === categorie.id }"
            @click="categorieSelectionnee = categorie.id"
          >
            {{ categorie.libelle }}
          </button>
        </div>
      </div>
    </ion-header>

    <ion-content class="feed-content">
      <div class="feed-content__inner">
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
            <span class="feed-live"><span /> En direct</span>
          </div>

          <div v-if="!publicationsFiltrees.length" class="feed-empty">
            <p>
              {{
                publications.length
                  ? 'Aucune publication pour ces filtres.'
                  : 'Aucune publication pour le moment.'
              }}
            </p>
            <ion-button @click="allerPublier">Publier un objet</ion-button>
          </div>

          <publication-card
            v-for="publication in publicationsFiltrees"
            :key="publication.id"
            :publication="publication"
            :categorie="libelleCategorie(publication.categorieId)"
            :ville="libelleVille(publication.villeId)"
            @ouvrir="ouvrir"
            @discuter="discuter"
          />
        </template>
      </div>
    </ion-content>

    <ion-footer class="feed-footer">
      <nav class="feed-navigation" aria-label="Navigation principale">
        <button class="feed-navigation__item feed-navigation__item--active" aria-current="page">
          <ion-icon :icon="newspaperOutline" />
          <span>Fil</span>
        </button>
        <button class="feed-navigation__item" @click="allerMessages">
          <ion-icon :icon="chatbubbleEllipsesOutline" />
          <span>Messages</span>
        </button>
        <button class="feed-navigation__item" @click="allerPublier">
          <ion-icon :icon="addCircleOutline" />
          <span>Publier</span>
        </button>
        <button class="feed-navigation__item" @click="allerProfil">
          <ion-icon :icon="personOutline" />
          <span>Profil</span>
        </button>
      </nav>
    </ion-footer>
  </ion-page>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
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
  locationOutline,
  logOutOutline,
  newspaperOutline,
  personCircleOutline,
  personOutline,
  searchOutline,
  swapHorizontalOutline,
} from 'ionicons/icons';
import PublicationCard from '@/components/PublicationCard.vue';
import { useReferentiels } from '@/composables/usePublications';
import { useAuth } from '@/composables/useAuth';
import type { Publication } from '@/models/publication.model';
import { creerOuRecupererConversation } from '@/services/messageService';
import { getPublicationsRecentes } from '@/services/publicationService';
import { LIMITES } from '@/utils/constantes';
import { afficherToastErreur } from '@/utils/notifications';

const ionRouter = useIonRouter();
const { user, profile, logout } = useAuth();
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
const nomUtilisateur = computed(
  () => profile.value?.nom || user.value?.displayName || user.value?.email || 'Mon profil',
);
const villeSelectionnee = ref('');
const categorieSelectionnee = ref('');
const villesVisibles = computed(() => villes.value.slice(0, 3));
const publicationsFiltrees = computed(() =>
  publications.value.filter(
    (publication) =>
      (!villeSelectionnee.value || publication.villeId === villeSelectionnee.value) &&
      (!categorieSelectionnee.value || publication.categorieId === categorieSelectionnee.value),
  ),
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

function allerRecherche(): void {
  ionRouter.push('/recherche');
}

function allerMessages(): void {
  ionRouter.push('/conversations');
}

function allerPublier(): void {
  ionRouter.push('/publier');
}

function allerProfil(): void {
  ionRouter.push('/profil');
}

async function deconnecter(): Promise<void> {
  try {
    await logout();
    ionRouter.replace('/connexion');
  } catch (e) {
    console.error(e);
    await afficherToastErreur('La déconnexion a échoué.');
  }
}

async function charger(): Promise<void> {
  chargement.value = true;
  erreur.value = '';
  try {
    publications.value = await getPublicationsRecentes(LIMITES.listePublications);
  } catch (e) {
    console.error(e);
    erreur.value = 'Impossible de charger les publications.';
  } finally {
    chargement.value = false;
  }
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

.feed-header {
  box-shadow: 0 2px 12px rgb(23 26 44 / 5%);
}

.feed-header ion-toolbar {
  --background: var(--feed-surface);
  --min-height: 58px;
  --padding-start: 14px;
  --padding-end: 10px;
}

.feed-header__bar {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}

.feed-brand {
  flex: 0 0 auto;
  color: var(--feed-ink);
  font-size: 1.05rem;
  font-weight: 800;
  letter-spacing: -0.04em;
}

.feed-brand > span:first-child {
  color: var(--feed-primary);
}

.feed-brand__slash {
  padding: 0 2px;
  color: #b6b8c5;
  font-weight: 400;
}

.feed-header__title {
  overflow: hidden;
  color: var(--feed-ink);
  font-size: 0.96rem;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.feed-header__icon,
.feed-header__profile {
  flex: 0 0 auto;
  --color: var(--feed-ink);
  margin: 0;
}

.feed-header__icon {
  margin-left: auto;
  font-size: 1.15rem;
}

.feed-header__publish {
  flex: 0 0 auto;
  min-height: 38px;
  --background: var(--feed-primary);
  --border-radius: 12px;
  --box-shadow: 0 4px 10px rgb(80 70 229 / 20%);
  font-size: 0.78rem;
  font-weight: 700;
  text-transform: none;
}

.feed-header__publish ion-icon {
  margin-right: 4px;
  font-size: 1rem;
}

.feed-header__profile {
  min-width: 0;
  max-width: 120px;
  --padding-start: 3px;
  --padding-end: 3px;
  font-size: 1.45rem;
}

.feed-header__profile span {
  overflow: hidden;
  max-width: 72px;
  color: var(--feed-ink);
  font-size: 0.68rem;
  font-weight: 650;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.feed-header__logout {
  flex: 0 0 auto;
  min-height: 36px;
  margin: 0;
  --color: var(--feed-muted);
  font-size: 1.15rem;
}

.feed-filters {
  display: grid;
  gap: 8px;
  padding: 7px 12px 11px;
  background: var(--feed-surface);
}

.feed-filters__cities,
.feed-filters__categories {
  display: flex;
  align-items: center;
  gap: 6px;
  overflow-x: auto;
  scrollbar-width: none;
}

.feed-filters__cities::-webkit-scrollbar,
.feed-filters__categories::-webkit-scrollbar {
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

.category-chip {
  min-height: 31px;
  padding: 0 13px;
  background: #f0f1fa;
  color: #34384b;
}

.category-chip--active {
  background: var(--feed-ink);
  color: #fff;
}

.feed-content {
  --background: var(--feed-background);
}

.feed-content__inner {
  max-width: 720px;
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

.feed-footer {
  border-top: 1px solid #eeeff5;
  background: var(--feed-surface);
}

.feed-navigation {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  max-width: 720px;
  min-height: 62px;
  margin: 0 auto;
  padding: 5px 8px max(5px, env(safe-area-inset-bottom));
}

.feed-navigation__item {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  border: 0;
  background: transparent;
  color: #777b8d;
  font: inherit;
  font-size: 0.66rem;
  font-weight: 600;
}

.feed-navigation__item ion-icon {
  font-size: 1.15rem;
}

.feed-navigation__item--active {
  color: var(--feed-primary);
}

@media (min-width: 720px) {
  .feed-content__inner {
    padding-top: 18px;
  }
}

@media (max-width: 380px) {
  .feed-header__bar {
    gap: 4px;
  }

  .feed-brand__slash,
  .feed-header__title,
  .feed-header__profile span {
    display: none;
  }

  .feed-header__icon {
    margin-left: auto;
  }

  .feed-header__logout {
    --padding-start: 2px;
    --padding-end: 2px;
  }
}
</style>
