import { toastController } from '@ionic/vue';
import type { Unsubscribe } from 'firebase/firestore';
import type { Conversation } from '@/models/conversation.model';
import type { Message } from '@/models/message.model';
import { getDernierMessageConversation, observerConversations } from '@/services/messageService';

async function notifierNouveauxMessages(messages: Message[]): Promise<void> {
  if (!messages.length) return;

  const message = messages[0].contenu.trim().slice(0, 100);
  const toast = await toastController.create({
    header: messages.length === 1 ? 'Nouveau message' : 'Nouveaux messages',
    message:
      messages.length === 1 && message
        ? message
        : `Vous avez reçu des messages dans ${messages.length} conversations.`,
    duration: 6000,
    color: 'primary',
    position: 'top',
  });
  await toast.present();
}

async function lireMessagesNonLus(
  conversations: Conversation[],
  utilisateurId: string,
  messagesDejaNotifies: Set<string>,
): Promise<Message[]> {
  const resultats = await Promise.all(
    conversations
      .filter((conversation) => conversation.dernierMessageId || conversation.dernierMessage)
      .map(async (conversation) => {
        try {
          return await getDernierMessageConversation(conversation.id);
        } catch (erreur) {
          console.error('Impossible de vérifier les messages non lus.', erreur);
          return null;
        }
      }),
  );

  const messagesNonLus = resultats.filter(
    (message): message is Message =>
      !!message &&
      !message.lu &&
      message.expediteurId !== utilisateurId &&
      !messagesDejaNotifies.has(message.id),
  );
  for (const message of messagesNonLus) messagesDejaNotifies.add(message.id);
  return messagesNonLus;
}

/** Notifie les nouveaux messages reçus pendant que l'utilisateur est connecté. */
export function observerNotificationsMessages(utilisateurId: string): Unsubscribe {
  const derniersMessagesVus = new Map<string, string>();
  const messagesDejaNotifies = new Set<string>();
  let premiereMiseAJour = true;

  return observerConversations(
    utilisateurId,
    (conversations) => {
      if (premiereMiseAJour) {
        premiereMiseAJour = false;
        for (const conversation of conversations) {
          derniersMessagesVus.set(
            conversation.id,
            conversation.dernierMessageId ||
              `${conversation.dateDernierMessage.getTime()}:${conversation.dernierMessage}`,
          );
        }

        void lireMessagesNonLus(conversations, utilisateurId, messagesDejaNotifies)
          .then(notifierNouveauxMessages)
          .catch((erreur: unknown) => {
            console.error('Impossible d’afficher les notifications de messages non lus.', erreur);
          });
        return;
      }

      for (const conversation of conversations) {
        const identifiantDernierMessage =
          conversation.dernierMessageId ||
          `${conversation.dateDernierMessage.getTime()}:${conversation.dernierMessage}`;
        const dernierMessageVu = derniersMessagesVus.get(conversation.id);
        const nouveauMessage = dernierMessageVu !== identifiantDernierMessage;

        derniersMessagesVus.set(conversation.id, identifiantDernierMessage);
        if (nouveauMessage) {
          void lireMessagesNonLus([conversation], utilisateurId, messagesDejaNotifies)
            .then(notifierNouveauxMessages)
            .catch((erreur: unknown) => {
              console.error('Impossible d’afficher la notification de message.', erreur);
            });
        }
      }
    },
    (erreur) => {
      console.error('Impossible de suivre les conversations pour les notifications.', erreur);
      void toastController
        .create({
          message: 'Notifications de messages indisponibles.',
          duration: 5000,
          color: 'warning',
          position: 'top',
        })
        .then((toast) => toast.present())
        .catch((erreur: unknown) => {
          console.error('Impossible d’afficher l’erreur des notifications.', erreur);
        });
    },
  );
}
