package app.wishlist2friends

import android.content.Intent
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
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.NavDestination.Companion.hasRoute
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavHostController
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import app.wishlist2friends.core.data.repository.SessionRepository
import app.wishlist2friends.feature.auth.SignInRoute
import app.wishlist2friends.feature.auth.authScreens
import app.wishlist2friends.feature.friends.FriendListsRoute
import app.wishlist2friends.feature.friends.FriendWishlistRoute
import app.wishlist2friends.feature.friends.FriendsRoute
import app.wishlist2friends.feature.friends.friendsScreens
import app.wishlist2friends.feature.pool.PoolRoute
import app.wishlist2friends.feature.pool.poolScreens
import app.wishlist2friends.feature.product.AddFromShareRoute
import app.wishlist2friends.feature.product.productScreens
import app.wishlist2friends.feature.wishlist.MyListRoute
import app.wishlist2friends.feature.wishlist.MyListsRoute
import app.wishlist2friends.feature.wishlist.wishlistScreens
import kotlinx.coroutines.launch

/**
 * The navigation graph. Features never navigate to each other directly: they expose callbacks
 * and this function decides where each one goes (ADR-0026).
 */
@Composable
fun W2fApp(session: SessionRepository, webBaseUrl: String, pendingShare: String?, onShareHandled: () -> Unit) {
    val navController = rememberNavController()
    val signedIn by session.signedIn.collectAsStateWithLifecycle()
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val openWeb = { path: String -> context.startActivity(Intent(Intent.ACTION_VIEW, "$webBaseUrl$path".toUri())) }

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
                BottomBar(navController)
            }
        },
    ) { padding ->
        NavHost(navController, startDestination = if (signedIn) MyListsRoute else SignInRoute, Modifier.padding(padding)) {
            val back: () -> Unit = { navController.popBackStack() }
            authScreens(onCreateAccount = { openWeb("criar-conta") }, onForgotPassword = { openWeb("esqueci-senha") })
            wishlistScreens(onOpenList = { navController.navigate(MyListRoute(it)) }, onBack = back)
            productScreens(onDone = { if (!navController.popBackStack()) navController.navigate(MyListsRoute) })
            friendsScreens(
                onOpenFriend = { navController.navigate(FriendListsRoute(it)) },
                onOpenList = { navController.navigate(FriendWishlistRoute(it)) },
                onOpenPool = { listId, itemId -> navController.navigate(PoolRoute(listId, itemId)) },
                onBack = back,
            )
            poolScreens(onBack = back)
            composable<AccountRoute> { AccountScreen(onOpenWeb = openWeb, onSignOut = { scope.launch { session.signOut() } }) }
        }
    }
}

@Composable
private fun BottomBar(navController: NavHostController) {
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
            label = { Text(stringResource(R.string.nav_friends)) },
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
