<template>
  <ion-app>
    <div class="application">
      <header v-if="afficherEntete" class="navigation-principale">
        <RouterLink
          to="/publications"
          class="navigation-principale__logo"
          aria-label="FindIt, accueil"
        >
          <span>Tadiav ' </span>IT
        </RouterLink>

        <div class="navigation-principale__milieu">
          <strong class="navigation-principale__espace">{{ titreEspace }}</strong>
          <RouterLink to="/publier" class="navigation-principale__publier">
            <ion-icon :icon="addCircleOutline" aria-hidden="true" />
            <span>Publier</span>
          </RouterLink>
        </div>

        <div class="navigation-principale__compte">
          <template v-if="user">
            <RouterLink
              to="/profil"
              class="navigation-principale__profil"
              aria-label="Mon profil"
              :class="{ 'navigation-principale__profil--actif': estActif('/profil') }"
            >
              <img
                v-if="profile?.photoUrl"
                class="navigation-principale__photo"
                :src="profile.photoUrl"
                :alt="`Photo de ${nomUtilisateur}`"
              />
              <ion-icon v-else :icon="personCircleOutline" aria-hidden="true" />
              <span>{{ nomUtilisateur }}</span>
            </RouterLink>
            <button
              type="button"
              class="navigation-principale__deconnexion"
              aria-label="Se déconnecter"
              :disabled="deconnexionEnCours"
              :aria-busy="deconnexionEnCours"
              @click="deconnecter"
            >
              <ion-icon :icon="logOutOutline" aria-hidden="true" />
              <span>{{ deconnexionEnCours ? 'Déconnexion...' : 'Déconnexion' }}</span>
            </button>
          </template>
          <RouterLink v-else to="/connexion" class="navigation-principale__connexion">
            Connexion
          </RouterLink>
        </div>
      </header>

      <ion-router-outlet class="application__contenu" />

      <nav v-if="afficherNavigationBas" class="navigation-bas" aria-label="Navigation principale">
        <RouterLink
          v-for="raccourci in raccourcis"
          :key="raccourci.chemin"
          :to="raccourci.chemin"
          class="navigation-bas__lien"
          :class="{ 'navigation-bas__lien--actif': estActif(raccourci.chemin) }"
          :aria-current="estActif(raccourci.chemin) ? 'page' : undefined"
        >
          <ion-icon :icon="raccourci.icone" aria-hidden="true" />
          <span>{{ raccourci.libelle }}</span>
        </RouterLink>
      </nav>
    </div>
  </ion-app>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { IonApp, IonIcon, IonRouterOutlet, useBackButton, useIonRouter } from '@ionic/vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import {
  addCircleOutline,
  chatbubbleEllipsesOutline,
  compassOutline,
  readerOutline,
  personCircleOutline,
  logOutOutline,
} from 'ionicons/icons';
import { useAuth } from '@/composables/useAuth';
import {
  observerNotificationsNouvellesPublications,
  observerNotificationsMessages,
  synchroniserNotificationsUtilisateur,
} from '@/services/notificationService';
import { afficherToastErreur } from '@/utils/notifications';

const route = useRoute();
const router = useRouter();
const ionRouter = useIonRouter();
const { unregister: retirerGestionRetour } = useBackButton(10, (continuer) => {
  if (ionRouter.canGoBack()) {
    ionRouter.back();
  } else if (route.path !== '/publications') {
    ionRouter.navigate('/publications', 'root', 'replace');
  } else {
    continuer();
  }
});
const { user, profile, logout } = useAuth();
let arreterNotifications: (() => void) | null = null;
let arreterNotificationsPublications: (() => void) | null = null;
const deconnexionEnCours = ref(false);

const raccourcis = [
  { chemin: '/publications', libelle: 'Fil', icone: readerOutline },
  { chemin: '/conversations', libelle: 'Messages', icone: chatbubbleEllipsesOutline },
  { chemin: '/publier', libelle: 'Publier', icone: addCircleOutline },
  { chemin: '/recherche', libelle: 'Explorer', icone: compassOutline },
  { chemin: '/profil', libelle: 'Profil', icone: personCircleOutline },
];

const nomUtilisateur = computed(
  () => profile.value?.nom?.trim() || user.value?.displayName?.trim() || 'Mon profil',
);

const afficherEntete = computed(() => route.path !== '/connexion' && route.path !== '/inscription');
const afficherNavigationBas = computed(
  () => route.path !== '/connexion' && route.path !== '/inscription',
);

const titreEspace = computed(() => {
  if (route.path.startsWith('/conversations') || route.path.startsWith('/discussion/')) {
    return 'Espace messages';
  }
  if (route.path.startsWith('/profil')) return 'Espace profil';
  if (route.path.startsWith('/recherche')) return 'Espace explorer';
  if (route.path.startsWith('/publier')) return 'Espace publication';
  if (route.path.startsWith('/mes-publications')) return 'Mes publications';
  if (route.path.startsWith('/publication/') && route.path.endsWith('/contact')) {
    return 'Espace contact';
  }
  if (route.path.startsWith('/publication/')) return 'Espace publication';
  return 'Espace publications';
});

const estActif = (chemin: string): boolean => {
  if (chemin === '/publications' && route.path.startsWith('/publication/')) return true;
  if (chemin === '/conversations' && route.path.startsWith('/discussion/')) return true;
  return route.path === chemin || route.path.startsWith(`${chemin}/`);
};

async function deconnecter(): Promise<void> {
  if (deconnexionEnCours.value) return;
  deconnexionEnCours.value = true;
  try {
    await logout();
    await router.replace({ name: 'Connexion' });
  } catch (e) {
    console.error(e);
    await afficherToastErreur('La déconnexion a échoué.');
  } finally {
    deconnexionEnCours.value = false;
  }
}

watch(
  user,
  (utilisateur) => {
    arreterNotifications?.();
    arreterNotificationsPublications?.();
    arreterNotifications = utilisateur ? observerNotificationsMessages(utilisateur.uid) : null;
    arreterNotificationsPublications = utilisateur
      ? observerNotificationsNouvellesPublications(utilisateur.uid)
      : null;
    if (utilisateur) {
      void synchroniserNotificationsUtilisateur(utilisateur.uid).catch((erreur: unknown) => {
        console.error('Impossible de synchroniser les notifications push.', erreur);
      });
    }
  },
  { immediate: true },
);

function ouvrirDepuisNotification(evenement: Event): void {
  const url = (evenement as CustomEvent<{ url?: unknown }>).detail?.url;
  if (
    typeof url === 'string' &&
    (url.startsWith('/publication/') || url.startsWith('/discussion/'))
  ) {
    void ionRouter.push(url);
  }
}

onMounted(() => {
  window.addEventListener('findit:open-notification', ouvrirDepuisNotification);
});

onBeforeUnmount(() => {
  retirerGestionRetour();
  arreterNotifications?.();
  arreterNotificationsPublications?.();
  window.removeEventListener('findit:open-notification', ouvrirDepuisNotification);
});
</script>

<style>
.application {
  display: flex;
  width: 100%;
  height: 100%;
  min-height: 0;
  flex-direction: column;
}

.navigation-principale {
  z-index: 10;
  display: flex;
  min-height: 58px;
  flex: 0 0 auto;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: env(safe-area-inset-top, 0px) 16px 0;
  box-sizing: border-box;
  border-bottom: 1px solid #e8e8ee;
  background: var(--ion-background-color, #fff);
}

.navigation-principale__logo {
  flex: 0 0 auto;
  color: #1c2035;
  font-size: 1.05rem;
  font-weight: 800;
  letter-spacing: -0.04em;
  text-decoration: none;
}

.navigation-principale__logo span {
  color: var(--ion-color-primary, #5046e5);
}

.navigation-principale__milieu,
.navigation-principale__compte {
  display: flex;
  align-items: center;
}

.navigation-principale__milieu {
  min-width: 0;
  flex: 1 1 auto;
  justify-content: center;
  gap: 12px;
}

.navigation-principale__espace {
  min-width: 0;
  overflow: hidden;
  color: #34384c;
  font-size: 0.9rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.navigation-principale__publier {
  display: inline-flex;
  flex: 0 0 auto;
  min-height: 44px;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 0 12px;
  border-radius: 10px;
  background: var(--ion-color-primary, #5046e5);
  box-shadow: 0 4px 10px rgb(80 70 229 / 20%);
  color: #fff;
  font-size: 0.78rem;
  font-weight: 700;
  text-decoration: none;
  white-space: nowrap;
}

.navigation-principale__publier ion-icon {
  font-size: 1rem;
}

.navigation-principale__compte {
  flex: 0 0 auto;
  justify-content: flex-end;
  gap: 8px;
}

.navigation-principale__profil,
.navigation-principale__deconnexion,
.navigation-principale__connexion {
  display: inline-flex;
  min-width: 44px;
  min-height: 44px;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 0 8px;
  border: 0;
  background: transparent;
  color: #454a60;
  font: inherit;
  font-size: 0.75rem;
  font-weight: 600;
  text-decoration: none;
}

.navigation-principale__profil ion-icon,
.navigation-principale__deconnexion ion-icon {
  flex: 0 0 auto;
  font-size: 1.4rem;
}

.navigation-principale__photo {
  width: 32px;
  height: 32px;
  flex: 0 0 32px;
  border: 2px solid #e8e8ee;
  border-radius: 50%;
  object-fit: cover;
}

.navigation-principale__profil span {
  overflow: hidden;
  max-width: 110px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.navigation-principale__profil--actif {
  color: var(--ion-color-primary, #5046e5);
}

.navigation-principale__connexion {
  color: var(--ion-color-primary, #5046e5);
}

.application__contenu {
  position: relative;
  min-height: 0;
  flex: 1 1 auto;
}

.publication-cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr));
  align-items: stretch;
  gap: 14px;
}

.navigation-bas {
  z-index: 10;
  display: grid;
  min-height: 62px;
  flex: 0 0 calc(62px + env(safe-area-inset-bottom, 0px));
  grid-template-columns: repeat(5, minmax(0, 1fr));
  box-sizing: border-box;
  padding: 4px 8px env(safe-area-inset-bottom, 0px);
  border-top: 1px solid #e8e8ee;
  background: var(--ion-background-color, #fff);
}

.navigation-bas__lien {
  display: flex;
  min-width: 0;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  color: var(--ion-color-medium, #737373);
  font-size: 0.68rem;
  font-weight: 600;
  text-decoration: none;
  -webkit-tap-highlight-color: transparent;
}

.navigation-bas__lien ion-icon {
  font-size: 1.15rem;
}

.navigation-bas__lien--actif {
  color: var(--ion-color-primary, #5046e5);
}

@media (max-width: 600px) {
  .navigation-principale {
    display: grid;
    grid-template-areas:
      'logo compte'
      'milieu milieu';
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 4px 8px;
    padding: max(8px, env(safe-area-inset-top, 0px)) 12px 8px;
  }

  .navigation-principale__logo {
    grid-area: logo;
    justify-self: start;
  }

  .navigation-principale__compte {
    grid-area: compte;
    gap: 4px;
  }

  .navigation-principale__profil span {
    max-width: 96px;
  }

  .navigation-principale__milieu {
    grid-area: milieu;
    width: 100%;
    min-height: 44px;
    justify-content: space-between;
    gap: 8px;
  }

  .navigation-principale__espace {
    font-size: 0.85rem;
  }

  .navigation-principale__publier {
    min-height: 44px;
    gap: 5px;
    padding: 0 12px;
    font-size: 0.78rem;
  }

  .navigation-principale__profil,
  .navigation-principale__deconnexion {
    padding: 0 8px;
  }
}

@media (max-width: 360px) {
  .navigation-principale {
    padding-right: 8px;
    padding-left: 8px;
  }

  .navigation-principale__publier {
    width: 44px;
    padding: 0;
  }

  .navigation-principale__publier span {
    display: none;
  }
}
</style>
