package br.com.wish2friends.core.network

import br.com.wish2friends.core.network.generated.apis.AccountApi
import br.com.wish2friends.core.network.generated.apis.CatalogApi
import br.com.wish2friends.core.network.generated.apis.FriendsApi
import br.com.wish2friends.core.network.generated.apis.GivingApi
import br.com.wish2friends.core.network.generated.apis.MobileApi
import br.com.wish2friends.core.network.generated.apis.ModerationApi
import br.com.wish2friends.core.network.generated.apis.PoolsApi
import br.com.wish2friends.core.network.generated.apis.ReservationsApi
import br.com.wish2friends.core.network.generated.apis.WishlistsApi
import java.util.concurrent.TimeUnit
import kotlinx.serialization.json.Json
import okhttp3.HttpUrl
import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import retrofit2.Retrofit
import retrofit2.converter.kotlinx.serialization.asConverterFactory
import retrofit2.converter.scalars.ScalarsConverterFactory

/** Lenient on purpose: a newer server may add fields the installed app does not know yet. */
val NetworkJson = Json {
    ignoreUnknownKeys = true
    explicitNulls = false
    coerceInputValues = true
}

/** The generated API interfaces, wired to one OkHttp client that signs and refreshes requests. */
class ApiClient(baseUrl: String, tokens: TokenStore, base: OkHttpClient = OkHttpClient()) {
    val baseUrl: HttpUrl = baseUrl.toHttpUrl()

    private val plain = base.newBuilder()
        .connectTimeout(TIMEOUT_SECONDS, TimeUnit.SECONDS)
        .readTimeout(TIMEOUT_SECONDS, TimeUnit.SECONDS)
        .build()

    val okHttp: OkHttpClient = plain.newBuilder()
        .addInterceptor(AuthInterceptor(tokens))
        .authenticator(TokenRefresher(this.baseUrl, tokens, plain))
        .build()

    private val retrofit = Retrofit.Builder()
        .baseUrl(this.baseUrl)
        .client(okHttp)
        .addConverterFactory(ScalarsConverterFactory.create())
        .addConverterFactory(NetworkJson.asConverterFactory("application/json".toMediaType()))
        .build()

    val account: AccountApi = retrofit.create(AccountApi::class.java)
    val catalog: CatalogApi = retrofit.create(CatalogApi::class.java)
    val friends: FriendsApi = retrofit.create(FriendsApi::class.java)
    val giving: GivingApi = retrofit.create(GivingApi::class.java)
    val mobile: MobileApi = retrofit.create(MobileApi::class.java)
    val moderation: ModerationApi = retrofit.create(ModerationApi::class.java)
    val pools: PoolsApi = retrofit.create(PoolsApi::class.java)
    val reservations: ReservationsApi = retrofit.create(ReservationsApi::class.java)
    val wishlists: WishlistsApi = retrofit.create(WishlistsApi::class.java)

    private companion object {
        const val TIMEOUT_SECONDS = 20L
    }
}
