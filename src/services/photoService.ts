const TAILLE_MAX_PHOTO_COMPRESSEE = 180 * 1024;
const TAILLE_MAX_PHOTO_PROFIL = 80 * 1024;
const TAILLE_MAX_TOTALE_PHOTOS_BASE64 = 750 * 1024;
const DIMENSION_MAX = 1280;
const DIMENSION_MAX_PHOTO_PROFIL = 512;

function chargerImage(fichier: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const url = URL.createObjectURL(fichier);

    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`Impossible de lire l’image « ${fichier.name} ».`));
    };
    image.src = url;
  });
}

function convertirCanvasEnBlob(canvas: HTMLCanvasElement, qualite: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('La compression de la photo a échoué.'));
      },
      'image/jpeg',
      qualite,
    );
  });
}

function convertirEnBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const lecteur = new FileReader();
    lecteur.onload = () => {
      if (typeof lecteur.result === 'string') resolve(lecteur.result);
      else reject(new Error('La conversion de la photo a échoué.'));
    };
    lecteur.onerror = () => reject(lecteur.error ?? new Error('La lecture de la photo a échoué.'));
    lecteur.readAsDataURL(blob);
  });
}

/** Redimensionne et compresse une image au format JPEG. */
async function compresserPhoto(
  fichier: File,
  tailleMax: number,
  dimensionMax: number,
): Promise<Blob> {
  const image = await chargerImage(fichier);
  const facteur = Math.min(1, dimensionMax / Math.max(image.naturalWidth, image.naturalHeight));
  const largeurInitiale = Math.max(1, Math.round(image.naturalWidth * facteur));
  const hauteurInitiale = Math.max(1, Math.round(image.naturalHeight * facteur));
  const qualites = [0.82, 0.68, 0.54, 0.4];
  const echelles = [1, 0.8, 0.64, 0.512];

  for (const echelle of echelles) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(largeurInitiale * echelle));
    canvas.height = Math.max(1, Math.round(hauteurInitiale * echelle));

    const contexte = canvas.getContext('2d');
    if (!contexte) throw new Error('La compression des photos n’est pas disponible.');

    contexte.fillStyle = '#fff';
    contexte.fillRect(0, 0, canvas.width, canvas.height);
    contexte.drawImage(image, 0, 0, canvas.width, canvas.height);

    for (const qualite of qualites) {
      const blob = await convertirCanvasEnBlob(canvas, qualite);
      if (blob.size <= tailleMax) return blob;
    }
  }

  throw new Error('La photo reste trop volumineuse après compression. Choisis une autre image.');
}

/** Redimensionne et compresse une image avant de la convertir en Data URL Base64. */
export async function compresserEtConvertirEnBase64(fichier: File): Promise<string> {
  return convertirEnBase64(
    await compresserPhoto(fichier, TAILLE_MAX_PHOTO_COMPRESSEE, DIMENSION_MAX),
  );
}

/** Produit une image de profil légère, adaptée à l'affichage d'un avatar. */
export async function compresserPhotoProfilEnBase64(fichier: File): Promise<string> {
  return convertirEnBase64(
    await compresserPhoto(fichier, TAILLE_MAX_PHOTO_PROFIL, DIMENSION_MAX_PHOTO_PROFIL),
  );
}

/** Garde une marge sous la limite Firestore de 1 Mio par document. */
export function validerTaillePhotosBase64(photos: string[]): void {
  const tailleTotale = photos
    .filter((photo) => photo.startsWith('data:image/'))
    .reduce((taille, photo) => taille + photo.length, 0);

  if (tailleTotale > TAILLE_MAX_TOTALE_PHOTOS_BASE64) {
    throw new Error(
      'La taille totale des photos dépasse la limite autorisée pour une publication.',
    );
  }
}
