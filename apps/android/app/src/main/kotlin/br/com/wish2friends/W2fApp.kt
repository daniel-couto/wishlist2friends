package br.com.wish2friends

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.widget.Toast
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.core.net.toUri
import androidx.lifecycle.compose.LifecycleResumeEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.NavDestination.Companion.hasRoute
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavHostController
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import br.com.wish2friends.core.data.repository.FriendRequestsRepository
import br.com.wish2friends.core.data.repository.SessionRepository
import br.com.wish2friends.feature.auth.SignInRoute
import br.com.wish2friends.feature.auth.authScreens
import br.com.wish2friends.feature.friends.FriendListsRoute
import br.com.wish2friends.feature.friends.FriendWishlistRoute
import br.com.wish2friends.feature.friends.FriendsRoute
import br.com.wish2friends.feature.friends.friendsScreens
import br.com.wish2friends.feature.giving.GivingLinks
import br.com.wish2friends.feature.giving.GivingRoute
import br.com.wish2friends.feature.giving.ReservationsRoute
import br.com.wish2friends.feature.giving.givingScreens
import br.com.wish2friends.feature.pool.PoolRoute
import br.com.wish2friends.feature.pool.poolScreens
import br.com.wish2friends.feature.product.AddFromShareRoute
import br.com.wish2friends.feature.product.AddItemRoute
import br.com.wish2friends.feature.product.productScreens
import br.com.wish2friends.feature.stores.StoresRoute
import br.com.wish2friends.feature.stores.storesScreens
import br.com.wish2friends.feature.wishlist.MyListRoute
import br.com.wish2friends.feature.wishlist.MyListsRoute
import br.com.wish2friends.feature.wishlist.wishlistScreens
import kotlinx.coroutines.launch

/**
 * The navigation graph. Features never navigate to each other directly: they expose callbacks
 * and this function decides where each one goes (ADR-0026).
 */
@Composable
fun W2fApp(
    session: SessionRepository,
    friendRequests: FriendRequestsRepository,
    webBaseUrl: String,
    pendingShare: String?,
    onShareHandled: () -> Unit,
) {
    val navController = rememberNavController()
    val signedIn by session.signedIn.collectAsStateWithLifecycle()
    val waitingRequests by friendRequests.waiting.collectAsStateWithLifecycle()
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val openWeb = { path: String -> context.startActivity(Intent(Intent.ACTION_VIEW, "$webBaseUrl$path".toUri())) }

    // There is no e-mail or push for a new request (ADR-0040): look again whenever the app comes back.
    LifecycleResumeEffect(signedIn) {
        if (signedIn) scope.launch { friendRequests.refresh() }
        onPauseOrDispose { }
    }
    LaunchedEffect(signedIn) {
        val target: Any = if (signedIn) MyListsRoute else SignInRoute
        navController.navigate(target) { popUpTo(0) { inclusive = true } }
    }
    LaunchedEffect(signedIn, pendingShare) {
        if (signedIn && pendingShare != null) {
            navController.navigate(AddFromShareRoute(pendingShare))
            onShareHandled()
        }
    }

    Scaffold(
        bottomBar = {
            if (signedIn) {
                BottomBar(navController, waitingRequests.size)
            }
        },
    ) { padding ->
        NavHost(navController, startDestination = if (signedIn) MyListsRoute else SignInRoute, Modifier.padding(padding)) {
            val back: () -> Unit = { navController.popBackStack() }
            authScreens(
                onCreateAccount = { openWeb("criar-conta") },
                onForgotPassword = { openWeb("esqueci-senha") },
                onTerms = { openWeb("termos") },
                onPrivacy = { openWeb("privacidade") },
            )
            wishlistScreens(
                onOpenList = { navController.navigate(MyListRoute(it)) },
                onAddItem = { navController.navigate(AddItemRoute(it)) },
                onOpenStores = { listId, item -> navController.navigate(StoresRoute(listId, item.id, item.title, own = true)) },
                onBack = back,
            )
            productScreens(onDone = { if (!navController.popBackStack()) navController.navigate(MyListsRoute) })
            friendsScreens(
                onOpenFriend = { navController.navigate(FriendListsRoute(it)) },
                onOpenList = { navController.navigate(FriendWishlistRoute(it)) },
                onOpenPool = if (BuildConfig.POOLS_ENABLED) {
                    { listId, itemId -> navController.navigate(PoolRoute(listId, itemId)) }
                } else {
                    null
                },
                onOpenStores = { listId, item -> navController.navigate(StoresRoute(listId, item.id, item.title, own = false)) },
                onBack = back,
            )
            if (BuildConfig.POOLS_ENABLED) poolScreens(onBack = back)
            givingScreens(
                GivingLinks(
                    onOpenReservations = { navController.navigate(ReservationsRoute) },
                    onOpenList = { navController.navigate(FriendWishlistRoute(it)) },
                    onOpenSharedList = { token -> openWeb("l/$token") },
                    onOpenFriends = { navController.navigateTopLevel(FriendsRoute) },
                    onOpenStore = { context.openSuggestedLink(it) },
                    onBack = back,
                ),
            )
            storesScreens(onOpenLink = { context.openSuggestedLink(it) }, onBack = back)
            composable<AccountRoute> { AccountScreen(onOpenWeb = openWeb, onSignOut = { scope.launch { session.signOut() } }) }
        }
    }
}

@Composable
private fun BottomBar(navController: NavHostController, waitingRequests: Int) {
    val entry by navController.currentBackStackEntryAsState()
    val destination = entry?.destination
    NavigationBar {
        NavigationBarItem(
            selected = destination?.hasRoute(MyListsRoute::class) == true,
            onClick = { navController.navigateTopLevel(MyListsRoute) },
            icon = {},
            label = { Text(stringResource(R.string.nav_lists)) },
        )
        NavigationBarItem(
            selected = destination?.hasRoute(FriendsRoute::class) == true,
            onClick = { navController.navigateTopLevel(FriendsRoute) },
            icon = {},
            label = {
                Text(
                    if (waitingRequests == 0) {
                        stringResource(R.string.nav_friends)
                    } else {
                        stringResource(R.string.nav_friends_waiting, waitingRequests)
                    },
                )
            },
        )
        NavigationBarItem(
            selected = destination?.hasRoute(GivingRoute::class) == true,
            onClick = { navController.navigateTopLevel(GivingRoute) },
            icon = {},
            label = { Text(stringResource(R.string.nav_giving)) },
        )
        NavigationBarItem(
            selected = destination?.hasRoute(AccountRoute::class) == true,
            onClick = { navController.navigateTopLevel(AccountRoute) },
            icon = {},
            label = { Text(stringResource(R.string.nav_account)) },
        )
    }
}

private fun NavHostController.navigateTopLevel(route: Any) = navigate(route) {
    popUpTo(graph.findStartDestination().id) { saveState = true }
    launchSingleTop = true
    restoreState = true
}

/** Links people sent us. The API only accepts http(s) links; checking again keeps any other scheme from reaching another app. */
private fun Context.openSuggestedLink(url: String) {
    val uri = url.toUri()
    if (uri.scheme != "https" && uri.scheme != "http") return
    try {
        startActivity(Intent(Intent.ACTION_VIEW, uri))
    } catch (_: ActivityNotFoundException) {
        Toast.makeText(this, R.string.no_browser, Toast.LENGTH_LONG).show()
    }
}
