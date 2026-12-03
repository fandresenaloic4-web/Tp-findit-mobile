import { Capacitor } from '@capacitor/core';
import { Camera, CameraDirection, CameraResultType, CameraSource } from '@capacitor/camera';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type DocumentSnapshot,
  type QueryConstraint,
} from 'firebase/firestore';
import { db } from '@/services/firebase';
import type { Publication, PublicationInput } from '@/models/publication.model';
import { validerTaillePhotosBase64 } from '@/services/photoService';
import { supprimerPhotosPublication } from '@/services/storageService';
import { estStatutType, type StatutType } from '@/models/statut.model';
import { COLLECTIONS, LIMITES, SOUS_COLLECTIONS } from '@/utils/constantes';
import { lireChaine, lireChaines, toDate } from '@/utils/firestore';

function lireStatut(donnees: DocumentData): StatutType {
  const valeur = lireChaine(donnees, 'statut');
  return estStatutType(valeur) ? valeur : 'perdu';
}

/**
 * Convertit un snapshot Firestore en modèle applicatif.
 * Les lectures sont typées explicitement plutôt que par `as Publication`.
 */
function versPublication(snapshot: DocumentSnapshot<DocumentData>): Publication {
  const donnees = snapshot.data() ?? {};
  return {
    id: snapshot.id,
    auteurId: lireChaine(donnees, 'auteurId'),
    categorieId: lireChaine(donnees, 'categorieId'),
    villeId: lireChaine(donnees, 'villeId'),
    statut: lireStatut(donnees),
    objet: lireChaine(donnees, 'objet'),
    description: lireChaine(donnees, 'description'),
    localisation: lireChaine(donnees, 'localisation'),
    datePublication: toDate(donnees.datePublication),
    dateTrouve: toDate(donnees.dateTrouve),
    photoUrls: lireChaines(donnees, 'photoUrls'),
  };
}

/** Données du formulaire : le statut est passé séparément. */
export type PublicationSansStatut = Omit<PublicationInput, 'statut'>;

/** Ouvre la caméra arrière sur mobile et retourne la photo prise. */
export function ouvrirCameraTelephone(): Promise<File | null> {
  if (Capacitor.isNativePlatform()) {
    return Camera.getPhoto({
      source: CameraSource.Camera,
      resultType: CameraResultType.DataUrl,
      direction: CameraDirection.Rear,
      quality: 90,
      correctOrientation: true,
      saveToGallery: false,
    })
      .then(async (photo) => {
        if (!photo.dataUrl) {
          throw new Error('La caméra n’a retourné aucune image.');
        }

        const reponse = await fetch(photo.dataUrl);
        const blob = await reponse.blob();
        const extension = blob.type.split('/')[1] || 'jpeg';
        return new File([blob], `photo.${extension}`, { type: blob.type || 'image/jpeg' });
      })
      .catch((erreur: unknown) => {
        if (erreur instanceof Error && erreur.message === 'User cancelled photos app') {
          return null;
        }
        throw erreur;
      });
  }

  if (typeof document === 'undefined' || !document.body) {
    return Promise.reject(new Error("La caméra n'est pas disponible dans cet environnement."));
  }

  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.setAttribute('capture', 'environment');
    input.style.display = 'none';

    const nettoyer = () => input.remove();
    input.addEventListener(
      'change',
      () => {
        const fichier = input.files?.[0] ?? null;
        nettoyer();
        resolve(fichier);
      },
      { once: true },
    );
    input.addEventListener(
      'cancel',
      () => {
        nettoyer();
        resolve(null);
      },
      { once: true },
    );

    document.body.append(input);
    try {
      input.click();
    } catch (erreur) {
      nettoyer();
      reject(erreur);
    }
  });
}

function donneesPublication(
  input: PublicationSansStatut,
  auteurId: string,
  statut: StatutType,
): DocumentData {
  return {
    ...input,
    statut,
    auteurId,
    datePublication: serverTimestamp(),
    dateTrouve: Timestamp.fromDate(input.dateTrouve),
  };
}

/**
 * Crée la publication et son premier mouvement de statut dans un seul batch :
 * les deux écritures réussissent ou échouent ensemble.
 */
export async function creerPublicationAvecHistorique(
  auteurId: string,
  input: PublicationSansStatut,
  statut: StatutType,
): Promise<string> {
  validerTaillePhotosBase64(input.photoUrls);
  const batch = writeBatch(db);
  const publicationRef = doc(collection(db, COLLECTIONS.publications));
  const mouvementRef = doc(collection(publicationRef, SOUS_COLLECTIONS.mouvementsStatut));

  batch.set(publicationRef, donneesPublication(input, auteurId, statut));
  batch.set(mouvementRef, { statut, dateChangement: serverTimestamp() });
  await batch.commit();

  return publicationRef.id;
}

export async function getPublication(id: string): Promise<Publication | null> {
  const snapshot = await getDoc(doc(db, COLLECTIONS.publications, id));
  return snapshot.exists() ? versPublication(snapshot) : null;
}

export async function getPublicationsRecentes(
  nombre: number = LIMITES.publicationsRecentes,
): Promise<Publication[]> {
  const requete = query(
    collection(db, COLLECTIONS.publications),
    orderBy('datePublication', 'desc'),
    limit(nombre),
  );
  const snapshot = await getDocs(requete);
  return snapshot.docs.map(versPublication);
}

export async function getPublicationsParAuteur(auteurId: string): Promise<Publication[]> {
  const requete = query(
    collection(db, COLLECTIONS.publications),
    where('auteurId', '==', auteurId),
    orderBy('datePublication', 'desc'),
  );
  const snapshot = await getDocs(requete);
  return snapshot.docs.map(versPublication);
}

export async function modifierPublication(
  id: string,
  changements: Partial<Omit<PublicationInput, 'statut'>>,
): Promise<void> {
  if (changements.photoUrls) validerTaillePhotosBase64(changements.photoUrls);
  const donnees: DocumentData = { ...changements };
  if (changements.dateTrouve) donnees.dateTrouve = Timestamp.fromDate(changements.dateTrouve);
  await updateDoc(doc(db, COLLECTIONS.publications, id), donnees);
}

export async function supprimerPublication(id: string): Promise<void> {
  if (!id.trim()) throw new Error('L’identifiant de la publication est obligatoire.');

  const publicationRef = doc(db, COLLECTIONS.publications, id);
  const publication = await getDoc(publicationRef);
  if (!publication.exists()) throw new Error('Cette publication n’existe plus.');

  const photoUrls = versPublication(publication).photoUrls;
  const photosDansStorage = photoUrls.some(
    (url) =>
      url.startsWith('https://firebasestorage.googleapis.com/') ||
      url.startsWith('https://storage.googleapis.com/') ||
      url.startsWith('gs://'),
  );
  if (photosDansStorage) await supprimerPhotosPublication(id);

  const mouvements = await getDocs(collection(publicationRef, SOUS_COLLECTIONS.mouvementsStatut));
  const mouvementsRestants = [...mouvements.docs];

  while (mouvementsRestants.length > 499) {
    const batch = writeBatch(db);
    for (const mouvement of mouvementsRestants.splice(0, 500)) {
      batch.delete(mouvement.ref);
    }
    await batch.commit();
  }

  const batchFinal = writeBatch(db);
  for (const mouvement of mouvementsRestants) {
    batchFinal.delete(mouvement.ref);
  }
  batchFinal.delete(publicationRef);
  await batchFinal.commit();
}

export interface FiltresServeur {
  categorieId?: string;
  villeId?: string;
  statut?: StatutType;
}

export async function rechercherPublications(
  filtres: FiltresServeur = {},
  nombre: number = LIMITES.recherche,
): Promise<Publication[]> {
  const contraintes: QueryConstraint[] = [];

  if (filtres.categorieId) contraintes.push(where('categorieId', '==', filtres.categorieId));
  if (filtres.villeId) contraintes.push(where('villeId', '==', filtres.villeId));
  if (filtres.statut) contraintes.push(where('statut', '==', filtres.statut));

  contraintes.push(orderBy('datePublication', 'desc'), limit(nombre));

  const requete = query(collection(db, COLLECTIONS.publications), ...contraintes);
  const snapshot = await getDocs(requete);
  return snapshot.docs.map(versPublication);
}
