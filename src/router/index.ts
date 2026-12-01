import { createRouter, createWebHistory } from '@ionic/vue-router';
import type { RouteRecordRaw } from 'vue-router';

import { useAuthStore } from '@/stores/authStore';

declare module 'vue-router' {
  interface RouteMeta {
    requiresAuth?: boolean;
    guestOnly?: boolean;
  }
}

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    redirect: '/connexion',
  },
  {
    path: '/connexion',
    name: 'Connexion',
    component: () => import('@/pages/ConnexionPage.vue'),
    meta: { guestOnly: true },
  },
  {
    path: '/inscription',
    name: 'Inscription',
    component: () => import('@/pages/InscriptionPage.vue'),
    meta: { guestOnly: true },
  },
  {
    path: '/publications',
    name: 'Publications',
    component: () => import('@/pages/ListePublicationsPage.vue'),
  },
  {
    path: '/mes-publications',
    name: 'MesPublications',
    component: () => import('@/pages/MesPublicationsPage.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/publication/:id',
    name: 'DetailPublication',
    component: () => import('@/pages/DetailPublicationPage.vue'),
  },
  {
    path: '/publication/:id/contact',
    name: 'ContactAuteur',
    component: () => import('@/pages/ContactAuteurPage.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/publier',
    name: 'PublierObjet',
    component: () => import('@/pages/PublierObjetPage.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/publier/:id',
    name: 'ModifierPublication',
    component: () => import('@/pages/PublierObjetPage.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/recherche',
    name: 'Recherche',
    component: () => import('@/pages/RecherchePage.vue'),
  },
  {
    path: '/profil',
    name: 'Profil',
    component: () => import('@/pages/ProfilPage.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/profil/modifier',
    name: 'ModifierProfil',
    component: () => import('@/pages/ModifierProfilPage.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/conversations',
    name: 'Conversations',
    component: () => import('@/pages/ConversationsPage.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/discussion/:id',
    name: 'Discussion',
    component: () => import('@/pages/DiscussionPage.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/publications',
  },
];

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
});

// Garde de route : la session est restaurée avant toute décision de navigation.
router.beforeEach(async (to) => {
  const authStore = useAuthStore();

  await authStore.waitForAuth();

  if (to.meta.requiresAuth && !authStore.isAuthenticated) {
    return {
      name: 'Connexion',
      query: { redirect: to.fullPath },
    };
  }

  if (to.meta.guestOnly && authStore.isAuthenticated) {
    return { name: 'Publications' };
  }

  return true;
});

export default router;
