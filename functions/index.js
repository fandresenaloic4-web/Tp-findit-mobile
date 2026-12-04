const { initializeApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const { getMessaging } = require('firebase-admin/messaging');
const { onDocumentCreated } = require('firebase-functions/v2/firestore');

initializeApp();

const db = getFirestore();
const LIMITE_TOKENS_PAR_ENVOI = 500;
const LIMITE_DESTINATAIRES_PAR_REQUETE = 30;

async function envoyerAuxAppareils(appareils, message) {
  const appareilsInvalides = [];
  const echecsEnvoi = [];

  for (let debut = 0; debut < appareils.length; debut += LIMITE_TOKENS_PAR_ENVOI) {
    const lot = appareils.slice(debut, debut + LIMITE_TOKENS_PAR_ENVOI);
    const appareilsAvecJeton = lot.filter(
      (appareil) => typeof appareil.data().token === 'string' && appareil.data().token,
    );
    if (!appareilsAvecJeton.length) continue;

    const reponse = await getMessaging().sendEachForMulticast({
      ...message,
      tokens: appareilsAvecJeton.map((appareil) => appareil.data().token),
    });

    reponse.responses.forEach((resultat, index) => {
      if (
        !resultat.success &&
        [
          'messaging/invalid-registration-token',
          'messaging/registration-token-not-registered',
        ].includes(resultat.error?.code ?? '')
      ) {
        appareilsInvalides.push(appareilsAvecJeton[index].ref);
      } else if (!resultat.success) {
        echecsEnvoi.push(resultat.error?.code ?? 'messaging/unknown-error');
      }
    });
  }

  if (echecsEnvoi.length) {
    console.error('Certains appareils n’ont pas reçu la notification.', {
      nombre: echecsEnvoi.length,
      codes: [...new Set(echecsEnvoi)],
    });
  }

  for (let debut = 0; debut < appareilsInvalides.length; debut += LIMITE_TOKENS_PAR_ENVOI) {
    const batch = db.batch();
    appareilsInvalides
      .slice(debut, debut + LIMITE_TOKENS_PAR_ENVOI)
      .forEach((reference) => batch.delete(reference));
    await batch.commit();
  }
}

exports.notifierNouvellePublication = onDocumentCreated(
  {
    document: 'publications/{publicationId}',
    region: 'us-central1',
  },
  async (event) => {
    const publication = event.data?.data();
    const auteurId = publication?.auteurId;
    if (typeof auteurId !== 'string' || !auteurId) {
      console.error('Publication sans auteur, notification ignorée.', event.params.publicationId);
      return;
    }

    const appareils = await db.collection('notificationDevices').where('uid', '!=', auteurId).get();
    if (appareils.empty) return;

    const titre =
      publication.statut === 'perdu' ? 'Nouvel objet perdu signalé' : 'Nouvel objet trouvé signalé';
    const objet =
      typeof publication.objet === 'string' && publication.objet.trim()
        ? publication.objet.trim()
        : 'Une nouvelle publication';
    const message = {
      notification: { title: titre, body: objet },
      data: {
        title: titre,
        body: objet,
        publicationId: event.params.publicationId,
        url: `/publication/${event.params.publicationId}`,
      },
      android: {
        priority: 'high',
        notification: {
          channelId: 'publications_alertes',
          visibility: 'public',
          defaultSound: true,
          defaultVibrateTimings: true,
        },
      },
      webpush: {
        headers: { Urgency: 'high' },
        notification: {
          icon: '/favicon.ico',
          data: { url: `/publication/${event.params.publicationId}` },
        },
      },
    };

    await envoyerAuxAppareils(appareils.docs, message);
  },
);

exports.notifierNouveauMessage = onDocumentCreated(
  {
    document: 'conversations/{conversationId}/messages/{messageId}',
    region: 'us-central1',
  },
  async (event) => {
    const message = event.data?.data();
    const expediteurId = message?.expediteurId;
    if (typeof expediteurId !== 'string' || !expediteurId) {
      console.error('Message sans expéditeur, notification ignorée.', event.params.messageId);
      return;
    }

    const conversation = await db
      .collection('conversations')
      .doc(event.params.conversationId)
      .get();
    if (!conversation.exists) {
      console.error('Conversation introuvable pour le message.', event.params.conversationId);
      return;
    }

    const participants = conversation.data()?.participants;
    if (!Array.isArray(participants)) {
      console.error('Conversation sans participants valides.', event.params.conversationId);
      return;
    }
    const destinataires = [...new Set(participants)].filter(
      (uid) => typeof uid === 'string' && uid !== expediteurId,
    );
    if (!destinataires.length) return;

    const url = `/discussion/${event.params.conversationId}`;
    const titre = 'Nouveau message';
    const notification = {
      notification: { title: titre, body: 'Vous avez reçu un nouveau message.' },
      data: {
        title: titre,
        body: 'Vous avez reçu un nouveau message.',
        conversationId: event.params.conversationId,
        messageId: event.params.messageId,
        url,
      },
      android: {
        priority: 'high',
        notification: { channelId: 'messages' },
      },
      webpush: {
        headers: { Urgency: 'high' },
        notification: {
          icon: '/favicon.ico',
          data: { url },
        },
      },
    };

    for (let debut = 0; debut < destinataires.length; debut += LIMITE_DESTINATAIRES_PAR_REQUETE) {
      const lot = destinataires.slice(debut, debut + LIMITE_DESTINATAIRES_PAR_REQUETE);
      const appareils = await db.collection('notificationDevices').where('uid', 'in', lot).get();
      await envoyerAuxAppareils(appareils.docs, notification);
    }
  },
);
