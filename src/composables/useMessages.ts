import { onIonViewWillLeave } from '@ionic/vue';
import { ref } from 'vue';
import type { Conversation } from '@/models/conversation.model';
import type { Message } from '@/models/message.model';
import {
  envoyerMessage,
  getConversation,
  marquerMessagesCommeLus,
  observerConversations,
  observerMessages,
} from '@/services/messageService';

export function useConversations() {
  const conversations = ref<Conversation[]>([]);
  const chargement = ref(true);
  const erreur = ref('');
  let arreterObservation: (() => void) | null = null;

  function arreter(): void {
    if (arreterObservation) {
      arreterObservation();
      arreterObservation = null;
    }
  }

  function observer(utilisateurId: string): void {
    arreter();
    chargement.value = true;
    erreur.value = '';

    arreterObservation = observerConversations(
      utilisateurId,
      (resultat) => {
        conversations.value = resultat;
        chargement.value = false;
      },
      () => {
        erreur.value = 'Impossible de charger les conversations.';
        chargement.value = false;
      },
    );
  }

  onIonViewWillLeave(arreter);

  return {
    conversations,
    chargement,
    erreur,
    observer,
    arreter,
  };
}

export function useDiscussion() {
  const conversation = ref<Conversation | null>(null);
  const messages = ref<Message[]>([]);
  const chargement = ref(true);
  const envoiEnCours = ref(false);
  const erreur = ref('');
  let arreterObservation: (() => void) | null = null;

  function arreter(): void {
    if (arreterObservation) {
      arreterObservation();
      arreterObservation = null;
    }
  }

  async function charger(conversationId: string, utilisateurId: string): Promise<void> {
    arreter();
    chargement.value = true;
    erreur.value = '';

    try {
      conversation.value = await getConversation(conversationId);
      if (!conversation.value) {
        erreur.value = 'Conversation introuvable.';
        chargement.value = false;
        return;
      }

      arreterObservation = observerMessages(
        conversationId,
        async (resultat) => {
          messages.value = resultat;
          chargement.value = false;
          try {
            await marquerMessagesCommeLus(conversationId, utilisateurId);
          } catch (e) {
            console.error(e);
          }
        },
        () => {
          erreur.value = 'Impossible de charger les messages.';
          chargement.value = false;
        },
      );
    } catch (e) {
      console.error(e);
      erreur.value = 'Impossible de charger la conversation.';
      chargement.value = false;
    }
  }

  async function envoyer(
    conversationId: string,
    expediteurId: string,
    contenu: string,
    photoUrl = '',
  ): Promise<boolean> {
    const texte = contenu.trim();
    if (!texte && !photoUrl) return false;

    envoiEnCours.value = true;
    try {
      await envoyerMessage(conversationId, expediteurId, texte, photoUrl);
      return true;
    } catch (e) {
      console.error(e);
      erreur.value = 'Impossible d’envoyer le message.';
      return false;
    } finally {
      envoiEnCours.value = false;
    }
  }

  onIonViewWillLeave(arreter);

  return {
    conversation,
    messages,
    chargement,
    envoiEnCours,
    erreur,
    charger,
    envoyer,
    arreter,
  };
}
