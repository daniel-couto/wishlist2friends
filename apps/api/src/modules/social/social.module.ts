import { Module } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { DATABASE, type Database } from '../../shared/db/database.js';
import { CLOCK, ID_GENERATOR, type Clock, type IdGenerator } from '../../shared/kernel/clock.js';
import { FriendBlocks } from './application/friend-blocks.js';
import { FriendRequests } from './application/friend-requests.js';
import { Friendships } from './application/friendships.js';
import {
  FRIEND_BLOCK_REPOSITORY,
  FRIEND_REQUEST_REPOSITORY,
  SOCIAL_REPOSITORY,
  type FriendBlockRepository,
  type FriendRequestRepository,
  type SocialRepository,
} from './application/ports.js';
import { DrizzleFriendBlockRepository } from './infrastructure/drizzle-friend-block.repository.js';
import { DrizzleFriendRequestRepository } from './infrastructure/drizzle-friend-request.repository.js';
import {
  DrizzleSocialRepository,
  sha256Hasher,
} from './infrastructure/drizzle-social.repository.js';
import { FriendBlocksController } from './interface/http/friend-blocks.controller.js';
import { FriendRequestsController } from './interface/http/friend-requests.controller.js';
import { FriendsController } from './interface/http/friends.controller.js';

const linkTokens = { next: () => randomBytes(16).toString('base64url') };

@Module({
  controllers: [FriendsController, FriendRequestsController, FriendBlocksController],
  providers: [
    {
      provide: SOCIAL_REPOSITORY,
      inject: [DATABASE],
      useFactory: (db: Database) => new DrizzleSocialRepository(db),
    },
    {
      provide: Friendships,
      inject: [SOCIAL_REPOSITORY, FRIEND_BLOCK_REPOSITORY, CLOCK, ID_GENERATOR],
      useFactory: (
        repo: SocialRepository,
        blocks: FriendBlockRepository,
        clock: Clock,
        ids: IdGenerator,
      ) => new Friendships(repo, blocks, sha256Hasher, clock, ids, linkTokens),
    },
    {
      provide: FRIEND_BLOCK_REPOSITORY,
      inject: [DATABASE],
      useFactory: (db: Database) => new DrizzleFriendBlockRepository(db),
    },
    {
      provide: FriendBlocks,
      inject: [FRIEND_BLOCK_REPOSITORY, CLOCK],
      useFactory: (blocks: FriendBlockRepository, clock: Clock) => new FriendBlocks(blocks, clock),
    },
    {
      provide: FRIEND_REQUEST_REPOSITORY,
      inject: [DATABASE],
      useFactory: (db: Database) => new DrizzleFriendRequestRepository(db),
    },
    {
      provide: FriendRequests,
      inject: [
        FRIEND_REQUEST_REPOSITORY,
        SOCIAL_REPOSITORY,
        FRIEND_BLOCK_REPOSITORY,
        CLOCK,
        ID_GENERATOR,
      ],
      useFactory: (
        requests: FriendRequestRepository,
        social: SocialRepository,
        blocks: FriendBlockRepository,
        clock: Clock,
        ids: IdGenerator,
      ) => new FriendRequests(requests, social, blocks, clock, ids, linkTokens),
    },
  ],
  exports: [Friendships],
})
export class SocialModule {}
