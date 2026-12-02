<template>
  <ion-app :class="{ 'ion-app--with-navigation': afficherNavigation }">
    <ion-router-outlet />
    <nav v-if="afficherNavigation" class="navigation-principale" aria-label="Navigation principale">
      <RouterLink
        v-for="raccourci in raccourcis"
        :key="raccourci.chemin"
        :to="raccourci.chemin"
        class="navigation-principale__lien"
        :class="{ 'navigation-principale__lien--actif': estActif(raccourci.chemin) }"
        :aria-current="estActif(raccourci.chemin) ? 'page' : undefined"
      >
        <ion-icon :icon="raccourci.icone" aria-hidden="true" />
        <span>{{ raccourci.libelle }}</span>
      </RouterLink>
    </nav>
  </ion-app>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, watch } from 'vue';
import { IonApp, IonIcon, IonRouterOutlet } from '@ionic/vue';
import { RouterLink, useRoute } from 'vue-router';
import {
  addCircleOutline,
  chatbubbleEllipsesOutline,
  compassOutline,
  personOutline,
  readerOutline,
} from 'ionicons/icons';
import { useAuth } from '@/composables/useAuth';
import { observerNotificationsMessages } from '@/services/notificationService';

const route = useRoute();
const { user } = useAuth();
let arreterNotifications: (() => void) | null = null;

const raccourcis = [
  { chemin: '/publications', libelle: 'Fil', icone: readerOutline },
  { chemin: '/conversations', libelle: 'Messages', icone: chatbubbleEllipsesOutline },
  { chemin: '/publier', libelle: 'Publier', icone: addCircleOutline },
  { chemin: '/recherche', libelle: 'Explorer', icone: compassOutline },
  { chemin: '/profil', libelle: 'Profil', icone: personOutline },
];

const afficherNavigation = computed(
  () => route.path !== '/connexion' && route.path !== '/inscription',
);

const estActif = (chemin: string): boolean => {
  if (chemin === '/publications' && route.path.startsWith('/publication/')) return true;
  return route.path === chemin || route.path.startsWith(`${chemin}/`);
};

watch(
  user,
  (utilisateur) => {
    arreterNotifications?.();
    arreterNotifications = utilisateur ? observerNotificationsMessages(utilisateur.uid) : null;
  },
  { immediate: true },
);

onBeforeUnmount(() => arreterNotifications?.());
</script>

<style>
.ion-app--with-navigation ion-content {
  --padding-bottom: calc(64px + env(safe-area-inset-bottom, 0px));
}

.navigation-principale {
  position: fixed;
  z-index: 20;
  right: 0;
  bottom: 0;
  left: 0;
  display: grid;
  box-sizing: border-box;
  height: calc(64px + env(safe-area-inset-bottom, 0px));
  grid-template-columns: repeat(5, minmax(0, 1fr));
  padding-bottom: env(safe-area-inset-bottom, 0px);
  border-top: 1px solid #e8e8ee;
  background: var(--ion-background-color, #fff);
}

.navigation-principale__lien {
  display: flex;
  min-width: 0;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  color: var(--ion-color-medium, #737373);
  font-size: 0.7rem;
  font-weight: 600;
  text-decoration: none;
  -webkit-tap-highlight-color: transparent;
}

.navigation-principale__lien ion-icon {
  font-size: 1.25rem;
}

.navigation-principale__lien--actif {
  color: var(--ion-color-primary, #5046e5);
}
</style>
