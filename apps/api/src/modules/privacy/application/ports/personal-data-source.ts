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
    purchasedAt: Date | null;
    createdAt: Date;
  }[];
  /** Items the user had reserved and the owner deleted, for 30 days (ADR-0046). */
  reservationsRemovedByOwner: { itemTitle: string; purchased: boolean; removedAt: Date }[];
  friends: { name: string; since: Date }[];
  /** Friend requests the user sent through someone's link and that still exist (ADR-0040). */
  friendRequestsSent: { to: string; createdAt: Date; expiresAt: Date }[];
  peopleBlocked: { name: string; blockedAt: Date }[];
  paymentDetails: {
    keyType: string;
    key: string;
    beneficiaryName: string;
    city: string;
    updatedAt: Date;
  } | null;
  paymentDetailChanges: { changedAt: Date; action: string; keyType: string; maskedKey: string }[];
  /** Pools on the user's items, with every declaration received (names as the owner sees them). */
  poolsOwned: {
    itemTitle: string;
    targetCents: number;
    status: string;
    contributions: {
      amountCents: number;
      message: string | null;
      status: string;
      declaredAt: Date;
    }[];
  }[];
  /** Declarations the user made on friends' pools. */
  contributionsMade: {
    itemTitle: string;
    amountCents: number;
    message: string | null;
    anonymous: boolean;
    status: string;
    declaredAt: Date;
  }[];
  reportsMade: { wishlistTitle: string; reason: string; createdAt: Date }[];
  /** Links the user suggested on items ("Outras lojas", ADR-0038). */
  storeSuggestionsMade: {
    itemTitle: string;
    url: string;
    priceCents: number | null;
    createdAt: Date;
  }[];
  /** Feedback the user sent about the app (ADR-0037). */
  feedbackSent: {
    kind: string;
    message: string;
    page: string | null;
    platform: string;
    allowContact: boolean;
    status: string;
    createdAt: Date;
  }[];
  /** E-mails about giving the user turned on (ADR-0048). */
  giftNotices: {
    priceDrops: boolean;
    priceDropSentAt: Date | null;
    weeklyWish: boolean;
    weeklyWishSentAt: Date | null;
  } | null;
  /** Notes the user wrote to go with gifts (ADR-0049). */
  giftNotesWritten: {
    itemTitle: string;
    message: string | null;
    createdAt: Date;
    deliveredAt: Date | null;
  }[];
  /** Only delivered ones: an undelivered note would spoil the surprise and is the giver's data. */
  giftNotesReceived: { from: string; itemTitle: string; message: string; deliveredAt: Date }[];
  /** Notes the user received and reported (ADR-0051). */
  giftNoteReportsMade: {
    message: string;
    reason: string;
    details: string | null;
    createdAt: Date;
  }[];
  /** Pool safety briefings the user finished: which text version, and when. */
  safetyBriefingsAccepted: { role: string; version: string; acceptedAt: Date }[];
}

export interface PersonalDataSource {
  collect(userId: string): Promise<PersonalData | null>;
}

export const PERSONAL_DATA_SOURCE = Symbol('PersonalDataSource');
