import { Module } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { DATABASE, type Database } from '../../shared/db/database.js';
import { CLOCK, ID_GENERATOR, type Clock, type IdGenerator } from '../../shared/kernel/clock.js';
import { Friendships } from './application/friendships.js';
import { SOCIAL_REPOSITORY, type SocialRepository } from './application/ports.js';
import {
  DrizzleSocialRepository,
  sha256Hasher,
} from './infrastructure/drizzle-social.repository.js';
import { FriendsController } from './interface/http/friends.controller.js';

@Module({
  controllers: [FriendsController],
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
        new Friendships(repo, sha256Hasher, clock, ids, {
          next: () => randomBytes(16).toString('base64url'),
        }),
    },
  ],
  exports: [Friendships],
})
export class SocialModule {}
