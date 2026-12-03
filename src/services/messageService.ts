import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
  type DocumentData,
  type DocumentSnapshot,
  type QueryDocumentSnapshot,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '@/services/firebase';
import type { Conversation } from '@/models/conversation.model';
import type { Message } from '@/models/message.model';
import { COLLECTIONS, SOUS_COLLECTIONS } from '@/utils/constantes';
import { lireChaine, toDate } from '@/utils/firestore';

function lireParticipants(donnees: DocumentData): string[] {
  const valeur = donnees.participants;
  return Array.isArray(valeur)
    ? valeur.filter((element): element is string => typeof element === 'string')
    : [];
}

function versConversation(
  snapshot: DocumentSnapshot<DocumentData> | QueryDocumentSnapshot<DocumentData>,
): Conversation {
  const donnees = snapshot.data() ?? {};
  return {
    id: snapshot.id,
    publicationId: lireChaine(donnees, 'publicationId'),
    participants: lireParticipants(donnees),
    dernierMessage: lireChaine(donnees, 'dernierMessage'),
    dernierMessageId: lireChaine(donnees, 'dernierMessageId'),
    dernierExpediteurId: lireChaine(donnees, 'dernierExpediteurId'),
    dateDernierMessage: toDate(donnees.dateDernierMessage),
    dateCreation: toDate(donnees.dateCreation),
  };
}

function versMessage(
  snapshot: DocumentSnapshot<DocumentData> | QueryDocumentSnapshot<DocumentData>,
): Message {
  const donnees = snapshot.data() ?? {};
  return {
    id: snapshot.id,
    expediteurId: lireChaine(donnees, 'expediteurId'),
    contenu: lireChaine(donnees, 'contenu'),
    photoUrl: lireChaine(donnees, 'photoUrl'),
    dateEnvoi: toDate(donnees.dateEnvoi),
    lu: donnees.lu === true,
  };
}

function idConversation(publicationId: string, utilisateurA: string, utilisateurB: string): string {
  const participants = [utilisateurA, utilisateurB].sort();
  return `${publicationId}__${participants[0]}__${participants[1]}`;
}

/** Crée la conversation si elle n'existe pas encore, puis retourne son identifiant. */
export async function creerOuRecupererConversation(
  publicationId: string,
  auteurId: string,
  utilisateurId: string,
): Promise<string> {
  if (!publicationId.trim() || !auteurId.trim() || !utilisateurId.trim()) {
    throw new Error('La publication et les deux utilisateurs sont obligatoires.');
  }
  if (auteurId === utilisateurId) {
    throw new Error('Vous ne pouvez pas démarrer une conversation avec vous-même.');
  }

  const conversationId = idConversation(publicationId, auteurId, utilisateurId);
  const conversationRef = doc(db, COLLECTIONS.conversations, conversationId);
  const snapshot = await getDoc(conversationRef);

  if (!snapshot.exists()) {
    await setDoc(conversationRef, {
      publicationId,
      participants: [auteurId, utilisateurId],
      dernierMessage: '',
      dernierMessageId: '',
      dernierExpediteurId: '',
      dateDernierMessage: serverTimestamp(),
      dateCreation: serverTimestamp(),
    });
  }

  return conversationId;
}

export async function getConversation(conversationId: string): Promise<Conversation | null> {
  const snapshot = await getDoc(doc(db, COLLECTIONS.conversations, conversationId));
  return snapshot.exists() ? versConversation(snapshot) : null;
}

/** Lit le message le plus récent d'une conversation. */
export async function getDernierMessageConversation(
  conversationId: string,
): Promise<Message | null> {
  const requete = query(
    collection(db, COLLECTIONS.conversations, conversationId, SOUS_COLLECTIONS.messages),
    orderBy('dateEnvoi', 'desc'),
    limit(1),
  );
  const snapshot = await getDocs(requete);
  return snapshot.empty ? null : versMessage(snapshot.docs[0]);
}

/** Observe en temps réel les conversations de l'utilisateur. */
export function observerConversations(
  utilisateurId: string,
  rappel: (conversations: Conversation[], depuisCache?: boolean) => void,
  rappelErreur?: (erreur: unknown) => void,
  inclureChangementsMetadonnees = false,
): Unsubscribe {
  const requete = query(
    collection(db, COLLECTIONS.conversations),
    where('participants', 'array-contains', utilisateurId),
    orderBy('dateDernierMessage', 'desc'),
  );

  return onSnapshot(
    requete,
    { includeMetadataChanges: inclureChangementsMetadonnees },
    (snapshot) => {
      rappel(snapshot.docs.map(versConversation), snapshot.metadata.fromCache);
    },
    (erreur) => {
      console.error(erreur);
      rappelErreur?.(erreur);
    },
  );
}

/** Observe en temps réel les messages d'une conversation. */
export function observerMessages(
  conversationId: string,
  rappel: (messages: Message[]) => void,
  rappelErreur?: (erreur: unknown) => void,
): Unsubscribe {
  const requete = query(
    collection(db, COLLECTIONS.conversations, conversationId, SOUS_COLLECTIONS.messages),
    orderBy('dateEnvoi', 'asc'),
  );

  return onSnapshot(
    requete,
    (snapshot) => {
      rappel(snapshot.docs.map(versMessage));
    },
    (erreur) => {
      console.error(erreur);
      rappelErreur?.(erreur);
    },
  );
}

/** Envoie un message et met à jour le dernier message de la conversation. */
export async function envoyerMessage(
  conversationId: string,
  expediteurId: string,
  contenu: string,
  photoUrl = '',
): Promise<void> {
  const texte = contenu.trim();
  if (!texte && !photoUrl) {
    throw new Error('Le message doit contenir du texte ou une photo.');
  }
  if (photoUrl && !photoUrl.startsWith('data:image/')) {
    throw new Error('La photo du message est invalide.');
  }

  const conversationRef = doc(db, COLLECTIONS.conversations, conversationId);
  const messageRef = doc(collection(conversationRef, SOUS_COLLECTIONS.messages));
  const batch = writeBatch(db);

  batch.set(messageRef, {
    expediteurId,
    contenu: texte,
    photoUrl,
    dateEnvoi: serverTimestamp(),
    lu: false,
  });

  batch.update(conversationRef, {
    dernierMessage: texte || '📷 Photo',
    dernierMessageId: messageRef.id,
    dernierExpediteurId: expediteurId,
    dateDernierMessage: serverTimestamp(),
  });

  await batch.commit();
}

/** Supprime un message envoyé par l'utilisateur et répare le résumé s'il s'agissait du dernier. */
export async function supprimerMessage(
  conversationId: string,
  messageId: string,
  utilisateurId: string,
): Promise<void> {
  if (!conversationId.trim() || !messageId.trim() || !utilisateurId.trim()) {
    throw new Error('La conversation, le message et l’utilisateur sont obligatoires.');
  }

  const conversationRef = doc(db, COLLECTIONS.conversations, conversationId);
  const messageRef = doc(conversationRef, SOUS_COLLECTIONS.messages, messageId);
  const messageSnapshot = await getDoc(messageRef);
  if (!messageSnapshot.exists()) {
    throw new Error('Le message à supprimer est introuvable.');
  }
  if (lireChaine(messageSnapshot.data(), 'expediteurId') !== utilisateurId) {
    throw new Error('Vous ne pouvez supprimer que vos propres messages.');
  }

  await deleteDoc(messageRef);
  const dernierMessage = await getDernierMessageConversation(conversationId);

  await runTransaction(db, async (transaction) => {
    const conversationSnapshot = await transaction.get(conversationRef);
    if (
      !conversationSnapshot.exists() ||
      lireChaine(conversationSnapshot.data(), 'dernierMessageId') !== messageId
    ) {
      return;
    }

    transaction.update(conversationRef, {
      dernierMessage: dernierMessage?.contenu || (dernierMessage?.photoUrl ? '📷 Photo' : ''),
      dernierMessageId: dernierMessage?.id ?? '',
      dernierExpediteurId: dernierMessage?.expediteurId ?? '',
      dateDernierMessage: dernierMessage?.dateEnvoi ?? serverTimestamp(),
    });
  });
}

/** Marque comme lus les messages reçus non lus dans la conversation. */
export async function marquerMessagesCommeLus(
  conversationId: string,
  utilisateurId: string,
): Promise<void> {
  const requete = query(
    collection(db, COLLECTIONS.conversations, conversationId, SOUS_COLLECTIONS.messages),
    where('lu', '==', false),
    limit(100),
  );
  const snapshot = await getDocs(requete);
  const aMarquer = snapshot.docs.filter((message) => {
    const donnees = message.data();
    return lireChaine(donnees, 'expediteurId') !== utilisateurId;
  });

  if (!aMarquer.length) return;

  const batch = writeBatch(db);
  for (const message of aMarquer) {
    batch.update(message.ref, { lu: true });
  }
  await batch.commit();
}
