<template>
  <ion-page class="connexion-page">
    <ion-header class="connexion-header">
      <ion-toolbar>
        <div class="connexion-header__brand">
          <span class="connexion-header__logo"><ion-icon :icon="searchOutline" /></span>
          <strong>FindIt</strong>
        </div>
      </ion-toolbar>
    </ion-header>

    <ion-content class="connexion-content">
      <main class="connexion-layout">
        <div class="connexion-intro">
          <div class="connexion-intro__icon">
            <ion-icon :icon="searchOutline" />
            <span><ion-icon :icon="lockClosedOutline" /></span>
          </div>
          <h1>Connexion</h1>
          <p>Connectez-vous pour retrouver vos objets<br />perdus ou déclarer une découverte.</p>
        </div>

        <form class="connexion-form" @submit.prevent="connecter">
          <label class="connexion-field">
            <span class="connexion-field__label"> Adresse e-mail <span>Requis</span> </span>
            <span class="connexion-field__control">
              <ion-icon :icon="mailOutline" />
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

          <label class="connexion-field">
            <span class="connexion-field__label">
              Mot de passe
              <span class="connexion-field__toggle">
                <ion-checkbox v-model="afficherMotDePasse" />
                Afficher
              </span>
            </span>
            <span class="connexion-field__control">
              <ion-icon :icon="keyOutline" />
              <ion-input
                v-model="motDePasse"
                :type="afficherMotDePasse ? 'text' : 'password'"
                autocomplete="current-password"
                placeholder="Votre mot de passe"
                aria-label="Mot de passe"
              />
              <ion-button
                type="button"
                class="connexion-field__eye"
                fill="clear"
                :aria-label="
                  afficherMotDePasse ? 'Masquer le mot de passe' : 'Afficher le mot de passe'
                "
                @click="afficherMotDePasse = !afficherMotDePasse"
              >
                <ion-icon :icon="afficherMotDePasse ? eyeOffOutline : eyeOutline" />
              </ion-button>
            </span>
            <ion-note v-if="erreurs.motDePasse" color="danger">{{ erreurs.motDePasse }}</ion-note>
          </label>

          <ion-button
            type="button"
            class="connexion-forgot"
            fill="clear"
            :disabled="reinitialisationEnCours"
            @click="reinitialiserMotDePasse"
          >
            {{ reinitialisationEnCours ? 'Envoi en cours...' : 'Mot de passe oublié ?' }}
          </ion-button>

          <ion-note v-if="error" class="connexion-error" color="danger">{{ error }}</ion-note>
          <ion-note v-if="messageReinitialisation" class="connexion-success" color="success">
            {{ messageReinitialisation }}
          </ion-note>

          <ion-button type="submit" expand="block" class="connexion-submit" :disabled="loading">
            <ion-spinner v-if="loading" slot="start" name="dots" />
            {{ loading ? 'Connexion...' : 'Se connecter' }}
            <ion-icon v-if="!loading" slot="end" :icon="arrowForwardOutline" />
          </ion-button>

          <p class="connexion-register">
            Pas encore de compte ?
            <button type="button" @click="naviguer('/inscription')">Inscrivez-vous</button>
          </p>
        </form>

        <div class="connexion-security">
          <ion-icon :icon="shieldCheckmarkOutline" />
          <span>Réseau sécurisé et certifié d'objets trouvés</span>
        </div>
      </main>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import {
  IonButton,
  IonCheckbox,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonNote,
  IonPage,
  IonSpinner,
  IonToolbar,
  useIonRouter,
} from '@ionic/vue';
import {
  arrowForwardOutline,
  eyeOffOutline,
  eyeOutline,
  keyOutline,
  lockClosedOutline,
  mailOutline,
  searchOutline,
  shieldCheckmarkOutline,
} from 'ionicons/icons';
import { useAuth } from '@/composables/useAuth';
import { envoyerLienReinitialisation } from '@/services/authService';
import { validerFormulaireConnexion, type ErreursFormulaire } from '@/utils/validation';

const ionRouter = useIonRouter();
const { login, loading, error, clearError } = useAuth();

const email = ref('');
const motDePasse = ref('');
const afficherMotDePasse = ref(false);
const erreurs = ref<ErreursFormulaire>({});
const reinitialisationEnCours = ref(false);
const messageReinitialisation = ref('');

const naviguer = (chemin: string) => {
  clearError();
  ionRouter.push(chemin);
};

const connecter = async () => {
  clearError();
  messageReinitialisation.value = '';
  erreurs.value = validerFormulaireConnexion(email.value, motDePasse.value);

  if (Object.keys(erreurs.value).length > 0) return;

  try {
    await login(email.value.trim(), motDePasse.value);
    clearError();
    ionRouter.replace('/publications');
  } catch {
    // Le message d'erreur est affiché via authStore.error.
  }
};

async function reinitialiserMotDePasse(): Promise<void> {
  clearError();
  messageReinitialisation.value = '';
  const adresse = email.value.trim();

  if (!adresse || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adresse)) {
    erreurs.value = { email: 'Entre une adresse e-mail valide pour recevoir le lien.' };
    return;
  }

  reinitialisationEnCours.value = true;
  try {
    await envoyerLienReinitialisation(adresse);
    messageReinitialisation.value = 'Un lien de réinitialisation a été envoyé à cette adresse.';
  } catch (e) {
    console.error(e);
    messageReinitialisation.value = "Impossible d'envoyer le lien. Vérifie ton adresse e-mail.";
  } finally {
    reinitialisationEnCours.value = false;
  }
}
</script>

<style scoped>
.connexion-page {
  --connexion-primary: #5046e5;
  --connexion-ink: #1c2035;
  --connexion-muted: #666d84;
  --connexion-background: #f8f7fd;
  --connexion-surface: #fff;
}

.connexion-header ion-toolbar {
  --background: var(--connexion-background);
  --min-height: 60px;
  --padding-start: 10px;
  --padding-end: 14px;
}

.connexion-header__brand {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--connexion-ink);
  font-size: 0.9rem;
}

.connexion-header__logo {
  display: grid;
  width: 25px;
  height: 25px;
  place-items: center;
  border-radius: 7px;
  background: #e8e7ff;
  color: var(--connexion-primary);
}

.connexion-header__logo ion-icon {
  font-size: 1rem;
}

.connexion-content {
  --background: var(--connexion-background);
}

.connexion-layout {
  width: min(100%, 440px);
  margin: 0 auto;
  padding: 18px 12px calc(28px + env(safe-area-inset-bottom));
}

.connexion-intro {
  margin: 0 0 18px;
  text-align: center;
}

.connexion-intro__icon {
  position: relative;
  display: grid;
  width: 52px;
  height: 52px;
  margin: 0 auto 10px;
  place-items: center;
  border-radius: 50%;
  background: #e5e3ff;
  color: var(--connexion-primary);
}

.connexion-intro__icon > ion-icon {
  font-size: 1.65rem;
}

.connexion-intro__icon > span {
  position: absolute;
  right: -3px;
  bottom: -3px;
  display: grid;
  width: 21px;
  height: 21px;
  place-items: center;
  border: 2px solid var(--connexion-background);
  border-radius: 50%;
  background: #e84f69;
  color: #fff;
}

.connexion-intro__icon > span ion-icon {
  font-size: 0.68rem;
}

.connexion-intro h1 {
  margin: 0 0 5px;
  color: var(--connexion-ink);
  font-size: 1.28rem;
  font-weight: 750;
}

.connexion-intro p {
  margin: 0;
  color: var(--connexion-muted);
  font-size: 0.76rem;
  line-height: 1.45;
}

.connexion-form {
  display: grid;
  gap: 12px;
  padding: 17px 15px 15px;
  border: 1px solid #eeedf5;
  border-radius: 15px;
  background: var(--connexion-surface);
  box-shadow: 0 4px 14px rgb(34 38 68 / 3%);
}

.connexion-field {
  display: grid;
  min-width: 0;
  gap: 5px;
}

.connexion-field__label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: #34384c;
  font-size: 0.67rem;
  font-weight: 700;
}

.connexion-field__label > span:not(.connexion-field__toggle) {
  color: #85899b;
  font-size: 0.61rem;
  font-weight: 500;
}

.connexion-field__toggle {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: #555a70;
  font-size: 0.64rem;
  font-weight: 500;
}

.connexion-field__toggle ion-checkbox {
  --size: 14px;
  --checkbox-background-checked: var(--connexion-primary);
  --border-radius: 3px;
  margin: 0;
}

.connexion-field__control {
  display: flex;
  min-height: 42px;
  align-items: center;
  gap: 8px;
  padding: 0 10px;
  border-radius: 10px;
  background: #f0f1ff;
  color: #757b91;
}

.connexion-field__control > ion-icon {
  flex: 0 0 auto;
  font-size: 0.95rem;
}

.connexion-field__control ion-input {
  min-width: 0;
  --color: #34384c;
  --placeholder-color: #7a8094;
  --placeholder-opacity: 0.9;
  font-size: 0.75rem;
}

.connexion-field__eye {
  flex: 0 0 auto;
  min-height: 30px;
  margin: 0;
  --color: #6f7590;
  font-size: 1rem;
}

.connexion-field ion-note,
.connexion-error,
.connexion-success {
  font-size: 0.67rem;
}

.connexion-forgot {
  justify-self: end;
  min-height: 20px;
  margin: -7px 0 0;
  --color: var(--connexion-primary);
  font-size: 0.65rem;
  font-weight: 650;
  text-transform: none;
}

.connexion-submit {
  min-height: 46px;
  margin: 2px 0 0;
  --background: var(--connexion-primary);
  --background-activated: #4238ce;
  --border-radius: 10px;
  --box-shadow: 0 4px 10px rgb(80 70 229 / 20%);
  font-size: 0.76rem;
  font-weight: 700;
  text-transform: none;
}

.connexion-submit ion-icon {
  font-size: 0.95rem;
}

.connexion-register {
  margin: 2px 0 0;
  color: #545a70;
  font-size: 0.67rem;
  text-align: center;
}

.connexion-register button {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--connexion-primary);
  font: inherit;
  font-weight: 700;
}

.connexion-security {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  margin: 17px auto 0;
  padding: 8px 11px;
  border-radius: 999px;
  background: #eeefff;
  color: #686e83;
  font-size: 0.65rem;
}

.connexion-security ion-icon {
  color: var(--connexion-primary);
  font-size: 0.9rem;
}

@media (min-height: 760px) {
  .connexion-layout {
    padding-top: 26px;
  }
}
</style>
