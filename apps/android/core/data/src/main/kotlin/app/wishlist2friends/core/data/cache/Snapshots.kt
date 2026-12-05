package app.wishlist2friends.core.data.cache

import androidx.room.Dao
import androidx.room.Database
import androidx.room.Entity
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.RoomDatabase
import androidx.room.Upsert
import javax.inject.Inject
import javax.inject.Singleton
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map
import kotlinx.serialization.KSerializer
import kotlinx.serialization.json.Json

/**
 * The offline read cache: the last answer for each screen, stored as JSON of the app's own models
 * (ADR-0026). Screens are small, so one row per screen is simpler than mirroring the API's tables,
 * and nothing in the app queries across screens.
 */
@Entity(tableName = "snapshots")
data class SnapshotEntity(@PrimaryKey val key: String, val json: String, val savedAtMillis: Long)

@Dao
interface SnapshotDao {
    @Query("SELECT * FROM snapshots WHERE `key` = :key")
    fun observe(key: String): Flow<SnapshotEntity?>

    @Upsert
    suspend fun put(snapshot: SnapshotEntity)

    @Query("DELETE FROM snapshots")
    suspend fun clear()
}

@Database(entities = [SnapshotEntity::class], version = 1, exportSchema = true)
abstract class CacheDatabase : RoomDatabase() {
    abstract fun snapshots(): SnapshotDao
}

@Singleton
class SnapshotStore @Inject constructor(private val dao: SnapshotDao) {
    private val json = Json { ignoreUnknownKeys = true }

    /** A snapshot that no longer parses (the app was updated) reads as missing, not as a crash. */
    fun <T> observe(key: String, serializer: KSerializer<T>): Flow<T?> = dao.observe(key)
        .map { row -> row?.let { runCatching { json.decodeFromString(serializer, it.json) }.getOrNull() } }
        .distinctUntilChanged()

    suspend fun <T> put(key: String, serializer: KSerializer<T>, value: T) {
        dao.put(SnapshotEntity(key, json.encodeToString(serializer, value), System.currentTimeMillis()))
    }

    suspend fun clear() = dao.clear()
}
