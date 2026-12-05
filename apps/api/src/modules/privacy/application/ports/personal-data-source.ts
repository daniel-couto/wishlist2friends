/** Everything we hold about one user, for the LGPD data-portability export (art. 18, V). */
export interface PersonalData {
  profile: { id: string; name: string; email: string; emailVerified: boolean; createdAt: Date };
  signInMethods: { provider: string; createdAt: Date }[];
  sessions: {
    createdAt: Date;
    expiresAt: Date;
    ipAddress: string | null;
    userAgent: string | null;
  }[];
  wishlists: {
    id: string;
    title: string;
    description: string | null;
    visibility: string;
    createdAt: Date;
    items: Record<string, unknown>[];
  }[];
  /** Reservations the user made on friends' lists (not reservations others made on the user's lists). */
  reservationsMade: {
    wishlistTitle: string;
    itemTitle: string;
    quantity: number;
    createdAt: Date;
  }[];
}

export interface PersonalDataSource {
  collect(userId: string): Promise<PersonalData | null>;
}

export const PERSONAL_DATA_SOURCE = Symbol('PersonalDataSource');
