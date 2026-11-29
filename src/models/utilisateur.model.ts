/** Document `utilisateurs/{uid}` : profil d'un utilisateur FindIt. */
export interface Utilisateur {
  id: string;
  nom: string;
  email: string;
  telephone: string;
  photoUrl: string;
  dateCreation: Date;
}

/** Données envoyées à l'inscription (l'id et la date sont ajoutés par le service). */
export type UtilisateurInput = Omit<Utilisateur, 'id' | 'dateCreation'>;

/** Champs du profil que l'utilisateur peut modifier. */
export type ModificationsUtilisateur = Partial<Pick<Utilisateur, 'nom' | 'telephone' | 'photoUrl'>>;
