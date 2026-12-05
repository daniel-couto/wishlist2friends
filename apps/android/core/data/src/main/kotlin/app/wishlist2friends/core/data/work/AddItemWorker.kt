package app.wishlist2friends.core.data.work

import android.content.Context
import androidx.hilt.work.HiltWorker
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequest
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkerParameters
import androidx.work.workDataOf
import app.wishlist2friends.core.data.repository.apiCall
import app.wishlist2friends.core.model.AppError
import app.wishlist2friends.core.model.toAppError
import app.wishlist2friends.core.network.ApiClient
import app.wishlist2friends.core.network.generated.models.AddItemRequest
import app.wishlist2friends.core.network.generated.models.ExtractRequest
import dagger.assisted.Assisted
import dagger.assisted.AssistedInject
import java.util.concurrent.TimeUnit

/**
 * Adds a shared product to a list once there is a connection. Reading the store page happens
 * here too, so sharing works offline: the person can close the app right after tapping Add.
 */
@HiltWorker
class AddItemWorker @AssistedInject constructor(
    @Assisted context: Context,
    @Assisted params: WorkerParameters,
    private val api: ApiClient,
) : CoroutineWorker(context, params) {
    override suspend fun doWork(): Result {
        val listId = inputData.getString(KEY_LIST) ?: return Result.failure()
        val url = inputData.getString(KEY_URL) ?: return Result.failure()
        val knownTitle = inputData.getString(KEY_TITLE)

        // Best effort: without a preview the item is saved with the link as its title.
        val preview = apiCall { api.catalog.extractProduct(ExtractRequest(url)) }.getOrNull()
        val request = AddItemRequest(
            title = (preview?.title?.value ?: knownTitle ?: url).take(MAX_TITLE),
            url = url,
            imageUrl = preview?.imageUrl?.value,
            priceCents = preview?.priceCents?.value,
            currency = preview?.currency?.value,
            brand = preview?.brand?.value,
            gtin = preview?.gtin?.value,
            mpn = preview?.mpn?.value,
            sku = preview?.sku?.value,
            priceSource = preview?.priceCents?.source,
        )
        val outcome = apiCall { api.wishlists.addItem(listId, request) }
        return when (outcome.exceptionOrNull()?.toAppError()) {
            null -> Result.success()
            AppError.Offline, AppError.RateLimited, is AppError.Unexpected -> Result.retry()
            // Signed out, list deleted or the item was refused: retrying will not help.
            else -> Result.failure()
        }
    }

    companion object {
        private const val KEY_LIST = "listId"
        private const val KEY_URL = "url"
        private const val KEY_TITLE = "title"
        private const val MAX_TITLE = 200
        private const val BACKOFF_SECONDS = 30L

        fun request(listId: String, url: String, title: String?): OneTimeWorkRequest =
            OneTimeWorkRequestBuilder<AddItemWorker>()
                .setInputData(workDataOf(KEY_LIST to listId, KEY_URL to url, KEY_TITLE to title))
                .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
                .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, BACKOFF_SECONDS, TimeUnit.SECONDS)
                .build()
    }
}
