package br.com.wish2friends

import android.content.Intent
import android.os.Bundle
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.mutableStateOf
import br.com.wish2friends.core.data.repository.FriendRequestsRepository
import br.com.wish2friends.core.data.repository.SessionRepository
import br.com.wish2friends.core.designsystem.W2fTheme
import br.com.wish2friends.feature.product.SharedText
import dagger.hilt.android.AndroidEntryPoint
import javax.inject.Inject

@AndroidEntryPoint
class MainActivity : ComponentActivity() {
    @Inject
    lateinit var session: SessionRepository

    @Inject
    lateinit var friendRequests: FriendRequestsRepository

    /** A product link shared from another app, waiting for the person to be signed in. */
    private val pendingShare = mutableStateOf<String?>(null)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        if (savedInstanceState == null) handle(intent)
        setContent {
            W2fTheme {
                W2fApp(
                    session = session,
                    friendRequests = friendRequests,
                    webBaseUrl = BuildConfig.API_BASE_URL,
                    pendingShare = pendingShare.value,
                    onShareHandled = { pendingShare.value = null },
                )
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handle(intent)
    }

    private fun handle(intent: Intent?) {
        if (intent?.action != Intent.ACTION_SEND) return
        val url = SharedText.firstUrl(intent.getStringExtra(Intent.EXTRA_TEXT))
        if (url == null) {
            Toast.makeText(this, R.string.share_no_link, Toast.LENGTH_LONG).show()
        } else {
            pendingShare.value = url
        }
    }
}
