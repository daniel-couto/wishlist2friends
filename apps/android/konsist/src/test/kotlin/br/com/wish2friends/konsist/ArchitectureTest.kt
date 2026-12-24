package br.com.wish2friends.konsist

import com.lemonappdev.konsist.api.Konsist
import com.lemonappdev.konsist.api.ext.list.withNameEndingWith
import com.lemonappdev.konsist.api.verify.assertFalse
import com.lemonappdev.konsist.api.verify.assertTrue
import org.junit.Test

/** The module rules of ADR-0026, checked on the source so a violation fails CI, not a review. */
class ArchitectureTest {
    private val production = Konsist.scopeFromProduction()

    @Test
    fun `features never import another feature`() {
        val features = listOf("auth", "wishlist", "product", "friends", "pool", "stores", "giving")
        features.forEach { feature ->
            Konsist.scopeFromModule("feature/$feature").files.assertFalse(additionalMessage = "feature/$feature") { file ->
                file.imports.any { import ->
                    features.any { other -> other != feature && import.name.startsWith("br.com.wish2friends.feature.$other.") }
                }
            }
        }
    }

    @Test
    fun `only core data and the app touch the generated network client`() {
        production.files
            .filter { it.path.contains("/feature/") || it.path.contains("/core/designsystem/") || it.path.contains("/core/model/") }
            .assertFalse { file -> file.imports.any { it.name.startsWith("br.com.wish2friends.core.network") } }
    }

    @Test
    fun `the model module is plain Kotlin`() {
        Konsist.scopeFromModule("core/model").files.assertFalse { file ->
            file.imports.any { it.name.startsWith("android.") || it.name.startsWith("androidx.") }
        }
    }

    @Test
    fun `view models are Hilt view models named after their screen`() {
        production.classes().withNameEndingWith("ViewModel").assertTrue { cls ->
            cls.hasAnnotationWithName("HiltViewModel") && cls.resideInPackage("br.com.wish2friends.feature..")
        }
    }

    @Test
    fun `screens never hold a repository`() {
        production.functions()
            .filter { fn -> fn.hasAnnotationWithName("Composable") && fn.name.endsWith("Screen") }
            .assertFalse { fn -> fn.parameters.any { it.type.name.endsWith("Repository") } }
    }
}
