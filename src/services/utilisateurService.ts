import {
  doc,
  getDoc,
  updateDoc,
  type DocumentData,
  type DocumentSnapshot,
} from 'firebase/firestore';
import { db } from '@/services/firebase';
import type { ModificationsUtilisateur, Utilisateur } from '@/models/utilisateur.model';
import { supprimerPhoto, uploadPhotoProfil } from '@/services/storageService';
import { COLLECTIONS } from '@/utils/constantes';
import { lireChaine, toDate } from '@/utils/firestore';

/**
 * Convertit un snapshot Firestore en modèle applicatif.
 * Les lectures sont typées explicitement plutôt que par `as Utilisateur`.
 */
function versUtilisateur(snapshot: DocumentSnapshot<DocumentData>): Utilisateur {
  const donnees = snapshot.data() ?? {};

  return {
    id: snapshot.id,
    nom: lireChaine(donnees, 'nom'),
    email: lireChaine(donnees, 'email'),
    telephone: lireChaine(donnees, 'telephone'),
    photoUrl: lireChaine(donnees, 'photoUrl'),
    dateCreation: toDate(donnees.dateCreation),
  };
}

/** Lit le profil `utilisateurs/{utilisateurId}`, ou `null` s'il n'existe pas. */
export async function getUtilisateur(utilisateurId: string): Promise<Utilisateur | null> {
  const snapshot = await getDoc(doc(db, COLLECTIONS.utilisateurs, utilisateurId));
  if (!snapshot.exists()) return null;

  return versUtilisateur(snapshot);
}

/** Met à jour les champs modifiables du profil (nom, téléphone, photoUrl). */
export async function modifierUtilisateur(
  utilisateurId: string,
  changements: ModificationsUtilisateur,
): Promise<void> {
  const donnees: DocumentData = { ...changements };
  await updateDoc(doc(db, COLLECTIONS.utilisateurs, utilisateurId), donnees);
}

/**
 * Téléverse la nouvelle photo dans Firebase Storage, enregistre son URL dans
 * Firestore puis supprime l'ancienne photo. Retourne la nouvelle URL.
 */
export async function changerPhotoProfil(
  utilisateurId: string,
  fichier: File,
  anciennePhotoUrl = '',
): Promise<string> {
  const nouvellePhotoUrl = await uploadPhotoProfil(utilisateurId, fichier);

  try {
    await modifierUtilisateur(utilisateurId, { photoUrl: nouvellePhotoUrl });
  } catch (e) {
    // Évite de laisser une photo orpheline si la mise à jour Firestore échoue.
    await supprimerPhoto(nouvellePhotoUrl).catch(() => undefined);
    throw e;
  }

  if (anciennePhotoUrl && anciennePhotoUrl !== nouvellePhotoUrl) {
    // Un échec de nettoyage ne doit pas annuler le changement de photo.
    await supprimerPhoto(anciennePhotoUrl).catch(() => undefined);
  }

  return nouvellePhotoUrl;
}
