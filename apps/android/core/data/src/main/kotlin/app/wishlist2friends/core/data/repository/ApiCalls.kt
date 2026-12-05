package app.wishlist2friends.core.data.repository

import app.wishlist2friends.core.model.AppError
import app.wishlist2friends.core.model.AppException
import app.wishlist2friends.core.network.NetworkJson
import app.wishlist2friends.core.network.generated.models.Problem
import kotlinx.coroutines.CancellationException
import retrofit2.Response
import java.io.IOException

/** Runs one API call and turns HTTP and network failures into AppError, so screens never see Retrofit. */
internal suspend fun <T> apiCall(call: suspend () -> Response<T>): Result<T> = try {
    val response = call()
    if (response.isSuccessful) {
        @Suppress("UNCHECKED_CAST")
        Result.success(response.body() ?: Unit as T)
    } else {
        Result.failure(AppException(errorFor(response)))
    }
} catch (e: CancellationException) {
    throw e
} catch (e: IOException) {
    Result.failure(AppException(AppError.Offline))
} catch (
    @Suppress("TooGenericExceptionCaught") e: RuntimeException,
) {
    Result.failure(AppException(AppError.Unexpected(e.message)))
}

private const val HTTP_UNAUTHORIZED = 401
private const val HTTP_NOT_FOUND = 404
private const val HTTP_TOO_MANY_REQUESTS = 429
private val CLIENT_ERRORS = 400..499

private fun errorFor(response: Response<*>): AppError = when (response.code()) {
    HTTP_UNAUTHORIZED -> AppError.Unauthorized
    HTTP_NOT_FOUND -> AppError.NotFound
    HTTP_TOO_MANY_REQUESTS -> AppError.RateLimited
    in CLIENT_ERRORS -> {
        val problem = response.errorBody()?.string()?.let {
            runCatching { NetworkJson.decodeFromString(Problem.serializer(), it) }.getOrNull()
        }
        // The API puts a stable code in the problem type, e.g. "item_fully_reserved".
        AppError.Rejected(problem?.type, problem?.detail)
    }
    else -> AppError.Unexpected("HTTP ${response.code()}")
}

internal fun <T> Result<T>.asUnit(): Result<Unit> = map { }
