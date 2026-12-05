package app.wishlist2friends.core.model

/** Why a call failed, in terms a screen can turn into a message. */
sealed interface AppError {
    data object Offline : AppError
    data object Unauthorized : AppError
    data object NotFound : AppError
    data object RateLimited : AppError
    data class Rejected(val code: String?, val detail: String?) : AppError
    data class Unexpected(val message: String?) : AppError
}

class AppException(val error: AppError) : Exception(error.toString())

fun Throwable.toAppError(): AppError = (this as? AppException)?.error ?: AppError.Unexpected(message)

/** What an offline-first screen shows: saved or fresh data, whether a refresh runs, and its last error. */
data class Loadable<T>(val data: T? = null, val refreshing: Boolean = false, val error: AppError? = null) {
    /** Nothing to show yet and still trying. */
    val initialLoading: Boolean get() = data == null && refreshing
}
