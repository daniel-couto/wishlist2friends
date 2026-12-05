import app.wishlist2friends.buildlogic.lib
import app.wishlist2friends.buildlogic.libs
import org.gradle.api.Plugin
import org.gradle.api.Project
import org.gradle.kotlin.dsl.apply
import org.gradle.kotlin.dsl.dependencies

class HiltConventionPlugin : Plugin<Project> {
    override fun apply(target: Project) = with(target) {
        apply(plugin = "com.google.devtools.ksp")
        apply(plugin = "com.google.dagger.hilt.android")
        dependencies {
            add("implementation", libs.lib("hilt-android"))
            add("ksp", libs.lib("hilt-compiler"))
            // Hilt 2.61 bundles kotlin-metadata-jvm 2.4, which cannot read Kotlin 2.5 classes.
            add("ksp", libs.lib("kotlin-metadata-jvm"))
            add("annotationProcessor", libs.lib("kotlin-metadata-jvm"))
        }
    }
}
