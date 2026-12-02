/** Document `conversations/{conversationId}/messages/{messageId}`. */
export interface Message {
  id: string;
  expediteurId: string;
  contenu: string;
  photoUrl: string;
  dateEnvoi: Date;
  lu: boolean;
}

/** Données saisies lors de l'envoi (id, date et état de lecture ajoutés par le service). */
export type MessageInput = Pick<Message, 'contenu'> & Partial<Pick<Message, 'photoUrl'>>;
