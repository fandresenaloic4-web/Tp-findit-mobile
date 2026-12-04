import { Capacitor, registerPlugin } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';
import { toastController } from '@ionic/vue';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { getMessaging, getToken, isSupported, onMessage } from 'firebase/messaging';
import type { Conversation } from '@/models/conversation.model';
import type { Message } from '@/models/message.model';
import app, { db } from '@/services/firebase';
import { getDernierMessageConversation, observerConversations } from '@/services/messageService';
import { COLLECTIONS } from '@/utils/constantes';

const CLE_APPAREIL = 'findit-notification-device-id';
const PUBLICATIONS_NOTIFIEES_MAX = 100;
const publicationsNotifiees = new Set<string>();
const configurationFirebaseNative = registerPlugin<{
  isConfigured(): Promise<{ configured: boolean }>;
}>('FirebaseConfig');
let arreterMessagesPush: Unsubscribe | null = null;
let utilisateurPushNatif = '';
let attenteJetonNatif: {
  utilisateurId: string;
  resolve: () => void;
  reject: (erreur: Error) => void;
  timeout: ReturnType<typeof setTimeout>;
} | null = null;

function identifiantAppareil(): string {
  let id = localStorage.getItem(CLE_APPAREIL);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(CLE_APPAREIL, id);
  }
  return id;
}

async function enregistrerJeton(
  utilisateurId: string,
  jeton: string,
  plateforme: 'android' | 'web',
): Promise<void> {
  await setDoc(doc(db, 'notificationDevices', identifiantAppareil()), {
    uid: utilisateurId,
    token: jeton,
    platform: plateforme,
    updatedAt: serverTimestamp(),
  });
}

async function notifierPublication(payload: {
  title?: string;
  body?: string;
  publicationId?: string;
}): Promise<void> {
  if (payload.publicationId && publicationsNotifiees.has(payload.publicationId)) return;
  if (payload.publicationId) {
    publicationsNotifiees.add(payload.publicationId);
    if (publicationsNotifiees.size > PUBLICATIONS_NOTIFIEES_MAX) {
      const anciennePublication = publicationsNotifiees.values().next().value;
      if (anciennePublication) publicationsNotifiees.delete(anciennePublication);
    }
  }

  const toast = await toastController.create({
    header: payload.title || 'Nouvelle publication',
    message: payload.body || 'Un nouvel objet vient d’être publié.',
    duration: 6000,
    color: 'primary',
    position: 'top',
  });
  await toast.present();
}

async function ecouterNotificationsNatives(utilisateurId: string): Promise<void> {
  if (utilisateurPushNatif === utilisateurId) return;
  if (utilisateurPushNatif) await PushNotifications.removeAllListeners();

  try {
    await PushNotifications.addListener('registration', (jeton) => {
      void enregistrerJeton(utilisateurId, jeton.value, 'android')
        .then(() => {
          if (attenteJetonNatif?.utilisateurId === utilisateurId) {
            clearTimeout(attenteJetonNatif.timeout);
            attenteJetonNatif.resolve();
            attenteJetonNatif = null;
          }
        })
        .catch((erreur: unknown) => {
          console.error('Impossible d’enregistrer le jeton push Android.', erreur);
          if (attenteJetonNatif?.utilisateurId === utilisateurId) {
            clearTimeout(attenteJetonNatif.timeout);
            attenteJetonNatif.reject(
              erreur instanceof Error ? erreur : new Error('Enregistrement du jeton impossible.'),
            );
            attenteJetonNatif = null;
          }
        });
    });

    await PushNotifications.addListener('registrationError', (erreur) => {
      console.error('Échec de l’enregistrement push Android.', erreur);
      if (attenteJetonNatif?.utilisateurId === utilisateurId) {
        clearTimeout(attenteJetonNatif.timeout);
        attenteJetonNatif.reject(new Error('Firebase Messaging n’a pas fourni de jeton Android.'));
        attenteJetonNatif = null;
      }
    });

    await PushNotifications.addListener('pushNotificationReceived', (notification) => {
      void notifierPublication({
        title: notification.title,
        body: notification.body,
        publicationId:
          typeof notification.data?.publicationId === 'string'
            ? notification.data.publicationId
            : undefined,
      }).catch((erreur: unknown) => {
        console.error('Impossible d’afficher la notification de publication.', erreur);
      });
    });

    await PushNotifications.addListener('pushNotificationActionPerformed', (action) => {
      const url = action.notification.data?.url;
      if (
        typeof url === 'string' &&
        (url.startsWith('/publication/') || url.startsWith('/discussion/'))
      ) {
        window.dispatchEvent(new CustomEvent('findit:open-notification', { detail: { url } }));
      }
    });
    utilisateurPushNatif = utilisateurId;
  } catch (erreur) {
    await PushNotifications.removeAllListeners();
    utilisateurPushNatif = '';
    throw erreur;
  }
}

async function enregistrerAndroid(
  utilisateurId: string,
  demanderPermission: boolean,
): Promise<void> {
  const { configured } = await configurationFirebaseNative.isConfigured();
  if (!configured) {
    throw new Error(
      'Firebase Android n’est pas configuré. Ajoute google-services.json pour com.tedavit.app dans android/app/.',
    );
  }

  let permission = await PushNotifications.checkPermissions();
  if (permission.receive !== 'granted' && demanderPermission) {
    permission = await PushNotifications.requestPermissions();
  }
  if (permission.receive !== 'granted') {
    throw new Error('Autorise les notifications dans les réglages Android pour continuer.');
  }

  await ecouterNotificationsNatives(utilisateurId);
  await PushNotifications.createChannel({
    id: 'publications_alertes',
    name: 'Nouvelles publications',
    description: 'Alertes lorsque de nouveaux objets sont publiés.',
    importance: 5,
    visibility: 1,
    vibration: true,
  });
  await PushNotifications.createChannel({
    id: 'messages',
    name: 'Nouveaux messages',
    description: 'Alertes lorsque vous recevez un nouveau message.',
    importance: 5,
    visibility: 1,
  });

  if (!demanderPermission) {
    await PushNotifications.register();
    return;
  }

  const jetonEnregistre = new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(() => {
      if (attenteJetonNatif?.utilisateurId === utilisateurId) attenteJetonNatif = null;
      reject(new Error('Le jeton Firebase Android n’a pas été reçu à temps.'));
    }, 20_000);
    attenteJetonNatif = { utilisateurId, resolve, reject, timeout };
  });

  try {
    await Promise.all([PushNotifications.register(), jetonEnregistre]);
  } catch (erreur) {
    if (attenteJetonNatif?.utilisateurId === utilisateurId) {
      clearTimeout(attenteJetonNatif.timeout);
      attenteJetonNatif = null;
    }
    throw erreur;
  }
}

async function enregistrerWeb(utilisateurId: string, demanderPermission: boolean): Promise<void> {
  if (
    typeof window === 'undefined' ||
    !('Notification' in window) ||
    !('serviceWorker' in navigator)
  ) {
    throw new Error('Les notifications web ne sont pas prises en charge par ce navigateur.');
  }
  if (!(await isSupported())) {
    throw new Error('Firebase Messaging n’est pas pris en charge par ce navigateur.');
  }

  if (Notification.permission !== 'granted' && demanderPermission) {
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      throw new Error('Autorise les notifications dans les réglages du navigateur.');
    }
  }
  if (Notification.permission !== 'granted') {
    throw new Error('Les notifications ne sont pas autorisées dans ce navigateur.');
  }

  const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY;
  if (!vapidKey) {
    throw new Error('La clé VAPID Firebase manque dans VITE_FIREBASE_VAPID_KEY.');
  }

  const serviceWorker = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
  const messaging = getMessaging(app);
  const jeton = await getToken(messaging, {
    vapidKey,
    serviceWorkerRegistration: serviceWorker,
  });
  if (!jeton) throw new Error('Firebase Messaging n’a pas fourni de jeton web.');

  await enregistrerJeton(utilisateurId, jeton, 'web');
  arreterMessagesPush?.();
  arreterMessagesPush = onMessage(messaging, (payload) => {
    void notifierPublication({
      title: payload.notification?.title ?? payload.data?.title,
      body: payload.notification?.body ?? payload.data?.body,
      publicationId: payload.data?.publicationId,
    }).catch((erreur: unknown) => {
      console.error('Impossible d’afficher la notification web.', erreur);
    });
  });
}

/** Affiche une alerte en premier plan pour les publications créées après l'abonnement. */
export function observerNotificationsNouvellesPublications(utilisateurId: string): Unsubscribe {
  const requete = query(
    collection(db, COLLECTIONS.publications),
    orderBy('datePublication', 'desc'),
    limit(50),
  );
  let premiereMiseAJour = true;

  return onSnapshot(
    requete,
    (snapshot) => {
      if (premiereMiseAJour) {
        premiereMiseAJour = false;
        return;
      }

      for (const changement of snapshot.docChanges()) {
        if (changement.type !== 'added') continue;
        const publication = changement.doc.data();
        if (publication.auteurId === utilisateurId) continue;

        void notifierPublication({
          title:
            publication.statut === 'perdu'
              ? 'Nouvel objet perdu signalé'
              : 'Nouvel objet trouvé signalé',
          body:
            typeof publication.objet === 'string' && publication.objet.trim()
              ? publication.objet.trim()
              : 'Un nouvel objet vient d’être publié.',
          publicationId: changement.doc.id,
        }).catch((erreur: unknown) => {
          console.error('Impossible d’afficher l’alerte de nouvelle publication.', erreur);
        });
      }
    },
    (erreur) => {
      console.error('Impossible de suivre les nouvelles publications.', erreur);
    },
  );
}

/** Enregistre le jeton FCM si l’utilisateur a déjà accordé la permission. */
export async function synchroniserNotificationsUtilisateur(utilisateurId: string): Promise<void> {
  const plateforme = Capacitor.getPlatform();
  if (plateforme === 'android') {
    const permission = await PushNotifications.checkPermissions();
    if (permission.receive === 'granted') await enregistrerAndroid(utilisateurId, false);
    return;
  }

  if (plateforme === 'web' && typeof Notification !== 'undefined') {
    if (Notification.permission === 'granted') await enregistrerWeb(utilisateurId, false);
  }
}

/** Demande l’autorisation puis enregistre cet appareil auprès de Firebase Messaging. */
export async function activerNotificationsUtilisateur(utilisateurId: string): Promise<void> {
  const plateforme = Capacitor.getPlatform();
  if (plateforme === 'android') {
    await enregistrerAndroid(utilisateurId, true);
    return;
  }
  if (plateforme === 'web') {
    await enregistrerWeb(utilisateurId, true);
    return;
  }
  throw new Error('Les notifications push sont configurées uniquement pour Android et le Web.');
}

/** Retire l’appareil des destinataires avant la déconnexion de l’utilisateur. */
export async function desinscrireNotificationsUtilisateur(utilisateurId: string): Promise<void> {
  try {
    const id = localStorage.getItem(CLE_APPAREIL);
    if (id) {
      const reference = doc(db, 'notificationDevices', id);
      const appareil = await getDoc(reference);
      if (appareil.exists() && appareil.data().uid === utilisateurId) await deleteDoc(reference);
    }
  } finally {
    arreterMessagesPush?.();
    arreterMessagesPush = null;
    if (Capacitor.getPlatform() === 'android') {
      await PushNotifications.removeAllListeners();
      utilisateurPushNatif = '';
    }
  }
}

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
  const messagesEnCours = new Set<string>();
  let premiereMiseAJour = true;

  return observerConversations(
    utilisateurId,
    (conversations, depuisCache = false) => {
      if (premiereMiseAJour) {
        for (const conversation of conversations) {
          derniersMessagesVus.set(
            conversation.id,
            conversation.dernierMessageId ||
              `${conversation.dateDernierMessage.getTime()}:${conversation.dernierMessage}`,
          );
        }
        premiereMiseAJour = depuisCache;
        return;
      }

      for (const conversation of conversations) {
        const identifiantDernierMessage =
          conversation.dernierMessageId ||
          `${conversation.dateDernierMessage.getTime()}:${conversation.dernierMessage}`;
        const dernierMessageVu = derniersMessagesVus.get(conversation.id);
        derniersMessagesVus.set(conversation.id, identifiantDernierMessage);

        if (
          dernierMessageVu !== identifiantDernierMessage &&
          !messagesDejaNotifies.has(identifiantDernierMessage) &&
          !messagesEnCours.has(identifiantDernierMessage)
        ) {
          messagesEnCours.add(identifiantDernierMessage);
          void lireMessagesNonLus([conversation], utilisateurId, messagesDejaNotifies)
            .then(notifierNouveauxMessages)
            .catch((erreur: unknown) => {
              console.error('Impossible d’afficher la notification de message.', erreur);
            })
            .finally(() => {
              messagesEnCours.delete(identifiantDernierMessage);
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
    true,
  );
}
