/** Document `conversations/{conversationId}` : fil entre deux utilisateurs autour d'une publication. */
export interface Conversation {
  id: string;
  publicationId: string;
  participants: string[];
  dernierMessage: string;
  dernierMessageId: string;
  dernierExpediteurId: string;
  dateDernierMessage: Date;
  dateCreation: Date;
}

/** Données nécessaires à la création d'une conversation. */
export type ConversationInput = Omit<
  Conversation,
  | 'id'
  | 'dateCreation'
  | 'dateDernierMessage'
  | 'dernierMessage'
  | 'dernierMessageId'
  | 'dernierExpediteurId'
>;
