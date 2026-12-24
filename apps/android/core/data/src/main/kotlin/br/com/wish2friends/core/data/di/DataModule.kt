package br.com.wish2friends.core.data.di

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.PreferenceDataStoreFactory
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.preferencesDataStoreFile
import androidx.room.Room
import androidx.work.WorkManager
import br.com.wish2friends.core.data.auth.EncryptedTokenStore
import br.com.wish2friends.core.data.auth.KeystoreTokenCipher
import br.com.wish2friends.core.data.cache.CacheDatabase
import br.com.wish2friends.core.data.cache.SnapshotDao
import br.com.wish2friends.core.data.repository.DefaultFriendRequestsRepository
import br.com.wish2friends.core.data.repository.DefaultFriendsRepository
import br.com.wish2friends.core.data.repository.DefaultGiftNotesRepository
import br.com.wish2friends.core.data.repository.DefaultGivingRepository
import br.com.wish2friends.core.data.repository.DefaultModerationRepository
import br.com.wish2friends.core.data.repository.DefaultPoolRepository
import br.com.wish2friends.core.data.repository.DefaultProductRepository
import br.com.wish2friends.core.data.repository.DefaultReservationsRepository
import br.com.wish2friends.core.data.repository.DefaultSessionRepository
import br.com.wish2friends.core.data.repository.DefaultStoresRepository
import br.com.wish2friends.core.data.repository.DefaultWishlistRepository
import br.com.wish2friends.core.data.repository.FriendRequestsRepository
import br.com.wish2friends.core.data.repository.FriendsRepository
import br.com.wish2friends.core.data.repository.GiftNotesRepository
import br.com.wish2friends.core.data.repository.GivingRepository
import br.com.wish2friends.core.data.repository.Mappers
import br.com.wish2friends.core.data.repository.ModerationRepository
import br.com.wish2friends.core.data.repository.PoolRepository
import br.com.wish2friends.core.data.repository.ProductRepository
import br.com.wish2friends.core.data.repository.ReservationsRepository
import br.com.wish2friends.core.data.repository.SessionRepository
import br.com.wish2friends.core.data.repository.StoresRepository
import br.com.wish2friends.core.data.repository.WishlistRepository
import br.com.wish2friends.core.network.ApiClient
import dagger.Binds
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.android.qualifiers.ApplicationContext
import dagger.hilt.components.SingletonComponent
import javax.inject.Named
import javax.inject.Singleton
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob

/** The API origin, e.g. "https://example.org/". The app module binds it from BuildConfig. */
const val API_BASE_URL = "apiBaseUrl"

@Module
@InstallIn(SingletonComponent::class)
internal object DataProvides {
    @Provides
    @Singleton
    fun appScope(): CoroutineScope = CoroutineScope(SupervisorJob() + Dispatchers.Default)

    @Provides
    @Singleton
    fun dataStore(@ApplicationContext context: Context, scope: CoroutineScope): DataStore<Preferences> =
        PreferenceDataStoreFactory.create(scope = CoroutineScope(scope.coroutineContext + Dispatchers.IO)) {
            context.preferencesDataStoreFile("session")
        }

    @Provides
    @Singleton
    fun tokenStore(dataStore: DataStore<Preferences>, scope: CoroutineScope): EncryptedTokenStore =
        EncryptedTokenStore(dataStore, KeystoreTokenCipher(), scope)

    @Provides
    @Singleton
    fun apiClient(@Named(API_BASE_URL) baseUrl: String, tokens: EncryptedTokenStore): ApiClient = ApiClient(baseUrl, tokens)

    @Provides
    fun mappers(api: ApiClient): Mappers = Mappers { path -> api.baseUrl.resolve(path)?.toString() ?: path }

    @Provides
    @Singleton
    fun database(@ApplicationContext context: Context): CacheDatabase =
        Room.databaseBuilder(context, CacheDatabase::class.java, "cache.db")
            // A cache: on a schema change it is cheaper to fetch again than to migrate.
            .fallbackToDestructiveMigration(dropAllTables = true)
            .build()

    @Provides
    fun snapshots(db: CacheDatabase): SnapshotDao = db.snapshots()

    @Provides
    @Singleton
    fun workManager(@ApplicationContext context: Context): WorkManager = WorkManager.getInstance(context)
}

@Module
@InstallIn(SingletonComponent::class)
internal interface DataBinds {
    @Binds
    fun session(impl: DefaultSessionRepository): SessionRepository

    @Binds
    fun wishlists(impl: DefaultWishlistRepository): WishlistRepository

    @Binds
    fun products(impl: DefaultProductRepository): ProductRepository

    @Binds
    fun friends(impl: DefaultFriendsRepository): FriendsRepository

    @Binds
    fun friendRequests(impl: DefaultFriendRequestsRepository): FriendRequestsRepository

    @Binds
    fun stores(impl: DefaultStoresRepository): StoresRepository

    @Binds
    fun moderation(impl: DefaultModerationRepository): ModerationRepository

    @Binds
    fun pools(impl: DefaultPoolRepository): PoolRepository

    @Binds
    fun giving(impl: DefaultGivingRepository): GivingRepository
}

@Module
@InstallIn(SingletonComponent::class)
internal interface GiftBinds {
    @Binds
    fun reservations(impl: DefaultReservationsRepository): ReservationsRepository

    @Binds
    fun notes(impl: DefaultGiftNotesRepository): GiftNotesRepository
}
