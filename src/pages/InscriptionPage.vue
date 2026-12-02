<template>
  <ion-page class="inscription-page">
    <!-- <ion-header class="inscription-header">
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button default-href="/publications" text="" />
        </ion-buttons>
        <div class="inscription-header__brand">
          <strong>FindIt</strong>
        </div>
      </ion-toolbar>
    </ion-header> -->

    <ion-content class="inscription-content">
      <main class="inscription-layout">
        <div class="inscription-progress">
          <button type="button" @click="naviguer('/connexion')">
            <ion-icon :icon="chevronBackOutline" />
            Retour
          </button>
        </div>

        <div class="inscription-intro">
          <div class="inscription-intro__icon">
            <ion-icon :icon="searchOutline" />
            <span><ion-icon :icon="addOutline" /></span>
          </div>
          <h1>Créer un compte</h1>
          <p>Renseignez vos informations pour utiliser FindIt.</p>
        </div>

        <form class="inscription-form" @submit.prevent="inscrire">
          <label class="inscription-field">
            <span class="inscription-field__label">Nom <span>Requis</span></span>
            <span class="inscription-field__control">
              <ion-icon :icon="personOutline" />
              <ion-input
                v-model="nom"
                type="text"
                autocomplete="name"
                placeholder="Votre nom"
                aria-label="Nom"
              />
            </span>
            <ion-note v-if="erreurs.nom" color="danger">{{ erreurs.nom }}</ion-note>
          </label>

          <label class="inscription-field">
            <span class="inscription-field__label">Adresse e-mail <span>Requis</span></span>
            <span class="inscription-field__control">
              <ion-icon :icon="atOutline" />
              <ion-input
                v-model="email"
                type="email"
                autocomplete="email"
                placeholder="vous@exemple.com"
                aria-label="Adresse e-mail"
              />
            </span>
            <ion-note v-if="erreurs.email" color="danger">{{ erreurs.email }}</ion-note>
          </label>

          <label class="inscription-field">
            <span class="inscription-field__label">
              Numéro de téléphone <span>Recommandé</span>
            </span>
            <span class="inscription-field__control">
              <ion-icon :icon="callOutline" />
              <ion-input
                v-model="telephone"
                type="tel"
                autocomplete="tel"
                placeholder="0612345678"
                aria-label="Numéro de téléphone"
              />
            </span>
            <ion-note v-if="erreurs.telephone" color="danger">{{ erreurs.telephone }}</ion-note>
          </label>

          <label class="inscription-field">
            <span class="inscription-field__label">Mot de passe</span>
            <span class="inscription-field__control">
              <ion-icon :icon="lockClosedOutline" />
              <ion-input
                v-model="motDePasse"
                :type="afficherMotDePasse ? 'text' : 'password'"
                name="password"
                autocomplete="new-password"
                placeholder="6 caractères minimum"
                aria-label="Mot de passe"
              />
              <button
                type="button"
                class="inscription-password-toggle"
                :aria-label="
                  afficherMotDePasse ? 'Masquer le mot de passe' : 'Afficher le mot de passe'
                "
                :aria-pressed="afficherMotDePasse"
                @click.stop.prevent="afficherMotDePasse = !afficherMotDePasse"
              >
                <ion-icon :icon="afficherMotDePasse ? eyeOffOutline : eyeOutline" />
              </button>
            </span>
            <ion-note v-if="erreurs.motDePasse" color="danger">{{ erreurs.motDePasse }}</ion-note>
            <span v-else class="inscription-password-hint">
              <ion-icon :icon="informationCircleOutline" />
              Au moins 6 caractères recommandés
            </span>
          </label>

          <ion-note v-if="error" class="inscription-error" color="danger">{{ error }}</ion-note>

          <ion-button type="submit" expand="block" class="inscription-submit" :disabled="loading">
            <ion-spinner v-if="loading" slot="start" name="dots" />
            {{ loading ? 'Création en cours...' : 'Créer mon compte' }}
            <ion-icon v-if="!loading" slot="end" :icon="arrowForwardOutline" />
          </ion-button>

          <p class="inscription-login">
            Déjà un compte ?
            <button type="button" @click="naviguer('/connexion')">Se connecter</button>
          </p>
        </form>

        <div class="inscription-privacy">
          <span class="inscription-privacy__icon"><ion-icon :icon="shieldCheckmarkOutline" /></span>
          <p>
            <strong>Confidentialité garantie</strong>
            <span>Vos données personnelles sont protégées et sécurisées.</span>
          </p>
        </div>

        <p class="inscription-community">
          <span aria-hidden="true">F</span>
          Rejoignez la communauté FindIt
        </p>
      </main>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import {
  IonButton,
  IonContent,
  IonIcon,
  IonInput,
  IonNote,
  IonPage,
  IonSpinner,
  useIonRouter,
} from '@ionic/vue';
import {
  addOutline,
  atOutline,
  callOutline,
  chevronBackOutline,
  eyeOffOutline,
  eyeOutline,
  informationCircleOutline,
  lockClosedOutline,
  personOutline,
  searchOutline,
  shieldCheckmarkOutline,
  arrowForwardOutline,
} from 'ionicons/icons';
import { useAuth } from '@/composables/useAuth';
import type { UserProfile } from '@/services/authService';
import { validerFormulaireInscription, type ErreursFormulaire } from '@/utils/validation';

const ionRouter = useIonRouter();
const { register, loading, error, clearError } = useAuth();

const nom = ref('');
const email = ref('');
const telephone = ref('');
const motDePasse = ref('');
const afficherMotDePasse = ref(false);
const erreurs = ref<ErreursFormulaire>({});

const naviguer = (chemin: string) => {
  clearError();
  ionRouter.push(chemin);
};

const inscrire = async () => {
  clearError();
  erreurs.value = validerFormulaireInscription(
    nom.value,
    email.value,
    telephone.value,
    motDePasse.value,
  );

  if (Object.keys(erreurs.value).length > 0) return;

  const profile: UserProfile = {
    nom: nom.value.trim(),
    email: email.value.trim(),
    telephone: telephone.value.trim(),
    photoUrl: '',
  };

  try {
    await register(email.value.trim(), motDePasse.value, profile);
    clearError();
    ionRouter.replace('/publications');
  } catch {
    // Le message d'erreur est affiché via authStore.error.
  }
};
</script>

<style scoped>
.inscription-page {
  --inscription-primary: #5046e5;
  --inscription-ink: #1c2035;
  --inscription-muted: #666d84;
  --inscription-background: #f8f7fd;
  --inscription-surface: #fff;
}

.inscription-header ion-toolbar {
  --background: var(--inscription-background);
  --min-height: 60px;
  --padding-start: 10px;
  --padding-end: 14px;
}

.inscription-header__brand {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--inscription-ink);
  font-size: 0.9rem;
}

.inscription-header__logo {
  display: grid;
  width: 25px;
  height: 25px;
  place-items: center;
  border-radius: 7px;
  background: #e8e7ff;
  color: var(--inscription-primary);
}

.inscription-header__logo ion-icon {
  font-size: 1rem;
}

.inscription-header__avatar,
.inscription-community > span {
  display: grid;
  place-items: center;
  border: 2px solid #e5e3ff;
  border-radius: 50%;
  background: #ebeaff;
  color: var(--inscription-primary);
  font-size: 0.7rem;
  font-weight: 750;
}

.inscription-header__avatar {
  width: 29px;
  height: 29px;
}

.inscription-content {
  --background: var(--inscription-background);
}

.inscription-layout {
  width: min(100%, 440px);
  margin: 0 auto;
  padding: 5px 12px calc(22px + env(safe-area-inset-bottom));
}

.inscription-progress {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 0 2px 12px;
}

.inscription-progress button {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--inscription-primary);
  font: inherit;
  font-size: 0.78rem;
}

.inscription-progress button ion-icon {
  font-size: 0.9rem;
}

.inscription-progress > span {
  color: #41465c;
  font-size: 0.74rem;
  font-weight: 650;
}

.inscription-intro {
  margin: 0 0 18px;
  text-align: center;
}

.inscription-intro__icon {
  position: relative;
  display: grid;
  width: 54px;
  height: 54px;
  margin: 0 auto 9px;
  place-items: center;
  border-radius: 15px;
  background: #e8e7ff;
  color: var(--inscription-primary);
}

.inscription-intro__icon > ion-icon {
  font-size: 1.65rem;
}

.inscription-intro__icon > span {
  position: absolute;
  right: -4px;
  bottom: -4px;
  display: grid;
  width: 22px;
  height: 22px;
  place-items: center;
  border: 2px solid var(--inscription-background);
  border-radius: 50%;
  background: #e83e62;
  color: #fff;
}

.inscription-intro__icon > span ion-icon {
  font-size: 0.8rem;
}

.inscription-intro h1 {
  margin: 0 0 5px;
  color: var(--inscription-ink);
  font-size: 1.28rem;
  font-weight: 750;
}

.inscription-intro p {
  margin: 0;
  color: var(--inscription-muted);
  font-size: 0.75rem;
}

.inscription-form {
  display: grid;
  gap: 12px;
}

.inscription-field {
  display: grid;
  min-width: 0;
  gap: 5px;
}

.inscription-field__label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: #34384c;
  font-size: 0.68rem;
  font-weight: 700;
}

.inscription-field__label > span {
  color: #777d91;
  font-size: 0.63rem;
  font-weight: 500;
}

.inscription-field__control {
  display: flex;
  min-height: 43px;
  align-items: center;
  gap: 9px;
  padding: 0 11px;
  border-radius: 10px;
  background: #f0f1ff;
  color: #626a84;
}

.inscription-field__control > ion-icon {
  flex: 0 0 auto;
  font-size: 0.98rem;
}

.inscription-field__control ion-input {
  flex: 1 1 auto;
  min-width: 0;
  --color: #34384c;
  --placeholder-color: #7a8094;
  --placeholder-opacity: 0.9;
  font-size: 0.75rem;
}

.inscription-field ion-note,
.inscription-error {
  font-size: 0.67rem;
}

.inscription-password-toggle {
  display: grid;
  flex: 0 0 30px;
  width: 30px;
  height: 30px;
  align-items: center;
  justify-items: center;
  margin-left: auto;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--inscription-primary);
  font: inherit;
  cursor: pointer;
  touch-action: manipulation;
}

.inscription-password-toggle ion-icon {
  font-size: 0.95rem;
}

.inscription-password-hint {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: #555b70;
  font-size: 0.64rem;
}

.inscription-password-hint ion-icon {
  color: var(--inscription-primary);
  font-size: 0.85rem;
}

.inscription-submit {
  min-height: 46px;
  margin: 5px 0 0;
  --background: var(--inscription-primary);
  --background-activated: #4238ce;
  --border-radius: 10px;
  font-size: 0.76rem;
  font-weight: 700;
  text-transform: none;
}

.inscription-submit ion-icon {
  font-size: 0.95rem;
}

.inscription-login {
  margin: 1px 0 3px;
  color: var(--inscription-primary);
  font-size: 0.75rem;
  text-align: center;
}

.inscription-login button {
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  font-weight: 700;
}

.inscription-privacy {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 16px;
  padding: 11px 12px;
  border: 1px solid #eeedf5;
  border-radius: 14px;
  background: var(--inscription-surface);
}

.inscription-privacy__icon {
  display: grid;
  width: 35px;
  height: 35px;
  flex: 0 0 auto;
  place-items: center;
  border-radius: 50%;
  background: #e8e7ff;
  color: var(--inscription-primary);
}

.inscription-privacy__icon ion-icon {
  font-size: 1.05rem;
}

.inscription-privacy p {
  display: grid;
  gap: 2px;
  margin: 0;
  color: #51566b;
  font-size: 0.68rem;
  line-height: 1.35;
}

.inscription-privacy strong {
  color: var(--inscription-ink);
}

.inscription-community {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin: 16px 0 0;
  color: #51566b;
  font-size: 0.66rem;
  font-weight: 600;
}

.inscription-community > span {
  width: 26px;
  height: 26px;
}

@media (min-height: 760px) {
  .inscription-layout {
    padding-top: 9px;
  }

  .inscription-intro {
    margin-bottom: 20px;
  }
}
</style>
