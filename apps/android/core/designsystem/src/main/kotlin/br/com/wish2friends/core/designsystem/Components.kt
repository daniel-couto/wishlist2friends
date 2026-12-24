package br.com.wish2friends.core.designsystem

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Card
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import br.com.wish2friends.core.model.AppError
import coil3.compose.AsyncImage

@Composable
fun LoadingBox(modifier: Modifier = Modifier) {
    Box(modifier.fillMaxSize(), contentAlignment = Alignment.Center) { CircularProgressIndicator() }
}

@Composable
fun EmptyState(message: String, modifier: Modifier = Modifier, action: (@Composable () -> Unit)? = null) {
    Column(
        modifier.fillMaxSize().padding(32.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text(message, style = MaterialTheme.typography.bodyLarge, textAlign = TextAlign.Center)
        action?.invoke()
    }
}

/** A thin banner for errors and "showing saved data" notices; the screen stays usable. */
@Composable
fun MessageBanner(message: String, modifier: Modifier = Modifier, onRetry: (() -> Unit)? = null) {
    Surface(color = MaterialTheme.colorScheme.secondaryContainer, modifier = modifier.fillMaxWidth()) {
        Row(Modifier.padding(horizontal = 16.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
            Text(message, style = MaterialTheme.typography.bodyMedium, modifier = Modifier.weight(1f))
            if (onRetry != null) {
                TextButton(onClick = onRetry) { Text(stringResource(R.string.ds_retry)) }
            }
        }
    }
}

@Composable
fun errorMessage(error: AppError): String = when (error) {
    AppError.Offline -> stringResource(R.string.ds_error_offline)
    AppError.Unauthorized -> stringResource(R.string.ds_error_unauthorized)
    AppError.NotFound -> stringResource(R.string.ds_error_not_found)
    AppError.RateLimited -> stringResource(R.string.ds_error_rate_limited)
    is AppError.Rejected -> problemMessages[error.code]?.let { stringResource(it) } ?: stringResource(R.string.ds_error_rejected)
    is AppError.Unexpected -> stringResource(R.string.ds_error_unexpected)
}

/** The same, for something the person just tried to do: there is no saved copy to fall back on. */
@Composable
fun actionErrorMessage(error: AppError): String =
    if (error == AppError.Offline) stringResource(R.string.ds_error_offline_action) else errorMessage(error)

/** The API's stable problem codes that the app explains in its own words (same texts as the web). */
private val problemMessages = mapOf(
    "EMAIL_NOT_VERIFIED" to R.string.ds_problem_email_not_verified,
    "exceeds_desired_quantity" to R.string.ds_problem_exceeds_desired_quantity,
    "owner_cannot_reserve" to R.string.ds_problem_owner_cannot_reserve,
    "too_many_items" to R.string.ds_problem_too_many_items,
    "own_pool" to R.string.ds_problem_own_pool,
    "pool_closed" to R.string.ds_problem_pool_closed,
    "already_confirmed" to R.string.ds_problem_already_confirmed,
    "too_many_requests" to R.string.ds_problem_too_many_requests,
    "invalid_url" to R.string.ds_problem_invalid_url,
    "blocked_destination" to R.string.ds_problem_blocked_destination,
    "collection_disabled" to R.string.ds_problem_collection_disabled,
    "robots_disallowed" to R.string.ds_problem_robots_disallowed,
    "unreachable" to R.string.ds_problem_unreachable,
    "not_a_page" to R.string.ds_problem_not_a_page,
    "friends_only" to R.string.ds_problem_friends_only,
    "invalid_store_link" to R.string.ds_problem_invalid_store_link,
    "duplicate_suggestion" to R.string.ds_problem_duplicate_suggestion,
    "too_many_suggestions" to R.string.ds_problem_too_many_suggestions,
    "cannot_report_own" to R.string.ds_problem_cannot_report_own,
    "already_delivered" to R.string.ds_problem_already_delivered,
    "not_friends" to R.string.ds_problem_not_friends,
)

/** The label of the button that opens "Outras lojas" for an item (ADR-0038). */
@Composable
fun otherStoresLabel(count: Int): String =
    if (count == 0) stringResource(R.string.ds_other_stores) else stringResource(R.string.ds_other_stores_count, count)

/** A product row: picture, title and the secondary line the caller chooses (price, store, status). */
@Composable
fun ProductCard(
    title: String,
    imageUrl: String?,
    modifier: Modifier = Modifier,
    subtitle: String? = null,
    titleMaxLines: Int = 2,
    trailing: (@Composable () -> Unit)? = null,
) {
    Card(modifier.fillMaxWidth()) {
        Row(Modifier.padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
            if (imageUrl != null) {
                AsyncImage(
                    model = imageUrl,
                    contentDescription = null,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.size(56.dp).clip(RoundedCornerShape(8.dp)),
                )
            }
            Column(Modifier.weight(1f).padding(horizontal = 12.dp)) {
                Text(title, style = MaterialTheme.typography.titleSmall, maxLines = titleMaxLines)
                if (subtitle != null) {
                    Text(subtitle, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.secondary)
                }
            }
            trailing?.invoke()
        }
    }
}
