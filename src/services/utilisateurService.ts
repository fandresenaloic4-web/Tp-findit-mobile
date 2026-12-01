import {
  doc,
  getDoc,
  updateDoc,
  type DocumentData,
  type DocumentSnapshot,
} from 'firebase/firestore';
import { db } from '@/services/firebase';
import type { ModificationsUtilisateur, Utilisateur } from '@/models/utilisateur.model';
import { supprimerPhoto, validerPhoto } from '@/services/storageService';
import { compresserPhotoProfilEnBase64 } from '@/services/photoService';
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

/** Prépare une image de profil compressée en Base64 pour la stocker dans Firestore. */
export async function preparerPhotoProfil(fichier: File): Promise<string> {
  const erreur = validerPhoto(fichier);
  if (erreur) throw new Error(erreur);
  return compresserPhotoProfilEnBase64(fichier);
}

/** Supprime l'ancienne photo Storage après migration du profil vers une Data URL. */
export async function supprimerAnciennePhotoProfil(photoUrl: string): Promise<void> {
  if (!photoUrl || photoUrl.startsWith('data:')) return;

  try {
    await supprimerPhoto(photoUrl);
  } catch (e) {
    console.error('Impossible de supprimer l’ancienne photo de profil dans Storage.', e);
  }
}
