<template>
  <ion-refresher slot="fixed" @ion-refresh="surActualisation">
    <ion-refresher-content
      pulling-text="Tirez pour actualiser"
      refreshing-spinner="crescent"
      refreshing-text="Actualisation…"
    />
  </ion-refresher>
</template>

<script setup lang="ts">
import { IonRefresher, IonRefresherContent } from '@ionic/vue';

const props = defineProps<{
  actualiser: () => void | Promise<void>;
}>();

async function surActualisation(event: CustomEvent<{ complete: () => void }>): Promise<void> {
  try {
    await props.actualiser();
  } finally {
    event.detail.complete();
  }
}
</script>
