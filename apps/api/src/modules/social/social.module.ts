import { Module } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { DATABASE, type Database } from '../../shared/db/database.js';
import { CLOCK, ID_GENERATOR, type Clock, type IdGenerator } from '../../shared/kernel/clock.js';
import { FriendRequests } from './application/friend-requests.js';
import { Friendships } from './application/friendships.js';
import {
  FRIEND_REQUEST_REPOSITORY,
  SOCIAL_REPOSITORY,
  type FriendRequestRepository,
  type SocialRepository,
} from './application/ports.js';
import { DrizzleFriendRequestRepository } from './infrastructure/drizzle-friend-request.repository.js';
import {
  DrizzleSocialRepository,
  sha256Hasher,
} from './infrastructure/drizzle-social.repository.js';
import { FriendRequestsController } from './interface/http/friend-requests.controller.js';
import { FriendsController } from './interface/http/friends.controller.js';

const linkTokens = { next: () => randomBytes(16).toString('base64url') };

@Module({
  controllers: [FriendsController, FriendRequestsController],
  providers: [
    {
      provide: SOCIAL_REPOSITORY,
      inject: [DATABASE],
      useFactory: (db: Database) => new DrizzleSocialRepository(db),
    },
    {
      provide: Friendships,
      inject: [SOCIAL_REPOSITORY, CLOCK, ID_GENERATOR],
      useFactory: (repo: SocialRepository, clock: Clock, ids: IdGenerator) =>
        new Friendships(repo, sha256Hasher, clock, ids, linkTokens),
    },
    {
      provide: FRIEND_REQUEST_REPOSITORY,
      inject: [DATABASE],
      useFactory: (db: Database) => new DrizzleFriendRequestRepository(db),
    },
    {
      provide: FriendRequests,
      inject: [FRIEND_REQUEST_REPOSITORY, SOCIAL_REPOSITORY, CLOCK, ID_GENERATOR],
      useFactory: (
        requests: FriendRequestRepository,
        social: SocialRepository,
        clock: Clock,
        ids: IdGenerator,
      ) => new FriendRequests(requests, social, clock, ids, linkTokens),
    },
  ],
  exports: [Friendships],
})
export class SocialModule {}
