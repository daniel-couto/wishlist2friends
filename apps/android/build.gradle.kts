// Root project: plugin versions live in gradle/libs.versions.toml, shared build logic in build-logic/.
plugins {
    alias(libs.plugins.android.application) apply false
    alias(libs.plugins.android.library) apply false
    alias(libs.plugins.kotlin.jvm) apply false
    alias(libs.plugins.kotlin.serialization) apply false
    alias(libs.plugins.compose.compiler) apply false
    alias(libs.plugins.ksp) apply false
    alias(libs.plugins.hilt) apply false
    alias(libs.plugins.room) apply false
    alias(libs.plugins.openapi.generator) apply false
    alias(libs.plugins.roborazzi) apply false
}

// ktlint and detekt run as plain CLIs (ADR-0026): no Gradle plugin has to keep up with AGP 9.
val ktlint: Configuration by configurations.creating
val detekt: Configuration by configurations.creating

// ktlint-cli publishes a plain jar and a self-contained (shadowed) one; the CLI needs the latter.
ktlint.attributes { attribute(Bundling.BUNDLING_ATTRIBUTE, objects.named(Bundling.SHADOWED)) }
detekt.attributes { attribute(Bundling.BUNDLING_ATTRIBUTE, objects.named(Bundling.EXTERNAL)) }

dependencies {
    ktlint(libs.ktlint.cli)
    detekt(libs.detekt.cli)
}

val sourceGlobs = listOf("**/src/**/*.kt", "**/*.gradle.kts", "!**/build/**")

tasks.register<JavaExec>("ktlintCheck") {
    group = "verification"
    description = "Checks Kotlin code style with ktlint."
    classpath = ktlint
    mainClass.set("com.pinterest.ktlint.Main")
    jvmArgs("--add-opens=java.base/java.lang=ALL-UNNAMED")
    args(sourceGlobs)
}

tasks.register<JavaExec>("ktlintFormat") {
    group = "formatting"
    description = "Fixes Kotlin code style with ktlint."
    classpath = ktlint
    mainClass.set("com.pinterest.ktlint.Main")
    jvmArgs("--add-opens=java.base/java.lang=ALL-UNNAMED")
    args(listOf("-F") + sourceGlobs)
}

tasks.register<JavaExec>("detekt") {
    group = "verification"
    description = "Runs detekt static analysis on all modules."
    classpath = detekt
    mainClass.set("io.gitlab.arturbosch.detekt.cli.Main")
    args(
        "--input",
        listOf("app", "core", "feature").joinToString(",") { layout.projectDirectory.dir(it).asFile.path },
        "--excludes",
        "**/build/**",
        "--config",
        layout.projectDirectory.file("config/detekt.yml").asFile.path,
        "--build-upon-default-config",
    )
}
