<template>
  <ion-app>
    <ion-router-outlet />
  </ion-app>
</template>

<script setup lang="ts">
import { onBeforeUnmount, watch } from 'vue';
import { IonApp, IonRouterOutlet } from '@ionic/vue';
import { useAuth } from '@/composables/useAuth';
import { observerNotificationsMessages } from '@/services/notificationService';

const { user } = useAuth();
let arreterNotifications: (() => void) | null = null;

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
