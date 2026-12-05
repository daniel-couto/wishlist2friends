import org.openapitools.generator.gradle.plugin.tasks.GenerateTask

plugins {
    id("w2f.jvm.library")
    alias(libs.plugins.kotlin.serialization)
    alias(libs.plugins.openapi.generator)
}

// The client is generated from the API's published contract on every build (ADR-0026), so the
// app cannot drift from the server. The 3.0.3 copy exists because the Kotlin templates are most
// reliable on OpenAPI 3.0.
val generatedDir = layout.buildDirectory.dir("generated/openapi")

val generateApiClient = tasks.named<GenerateTask>("openApiGenerate") {
    generatorName.set("kotlin")
    inputSpec.set(rootProject.layout.projectDirectory.file("../../packages/contracts/openapi-3.0.json").asFile.path)
    outputDir.set(generatedDir)
    packageName.set("app.wishlist2friends.core.network.generated")
    library.set("jvm-retrofit2")
    // Dates stay strings: the app only displays them, and this avoids java.time serializers.
    typeMappings.set(
        mapOf("DateTime" to "kotlin.String", "date" to "kotlin.String", "URI" to "kotlin.String", "UUID" to "kotlin.String"),
    )
    // The generated ApiClient and auth helpers are not used (ApiClient.kt wires Retrofit itself) and do not
    // compile with two API-key schemes in the spec.
    ignoreFileOverride.set(layout.projectDirectory.file(".openapi-generator-ignore").asFile.path)
    importMappings.set(emptyMap())
    configOptions.set(
        mapOf(
            "serializationLibrary" to "kotlinx_serialization",
            "useCoroutines" to "true",
            "enumPropertyNaming" to "UPPERCASE",
            "omitGradleWrapper" to "true",
            "omitGradlePluginVersions" to "true",
            "sourceFolder" to "src/main/kotlin",
        ),
    )
    globalProperties.set(mapOf("apis" to "", "models" to "", "supportingFiles" to ""))
    generateApiTests.set(false)
    generateModelTests.set(false)
    generateApiDocumentation.set(false)
    generateModelDocumentation.set(false)
    cleanupOutput.set(true)
}

sourceSets {
    main {
        kotlin.srcDir(generateApiClient.map { it.outputDir.get().dir("src/main/kotlin") })
    }
}

dependencies {
    api(libs.retrofit)
    api(libs.okhttp)
    implementation(libs.retrofit.kotlinx.serialization)
    implementation(libs.retrofit.scalars)
    implementation(libs.okhttp.logging)
    implementation(libs.kotlinx.serialization.json)
    implementation(libs.kotlinx.coroutines.core)
    testImplementation(libs.okhttp.mockwebserver)
}
