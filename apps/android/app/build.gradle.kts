plugins {
    id("w2f.android.application")
    id("w2f.hilt")
    alias(libs.plugins.kotlin.serialization)
}

/**
 * Release inputs come from Gradle properties or environment variables, never from the repository
 * (docs/release/play-store.md). Without a keystore, bundleRelease still builds an unsigned bundle,
 * which CI uses to check that R8 keeps the app working.
 */
fun releaseInput(name: String): String? {
    val value = providers.gradleProperty("w2f.$name").orElse(providers.environmentVariable("W2F_${name.uppercase()}")).orNull
    return value?.takeIf { it.isNotBlank() }
}

val uploadKeystore = releaseInput("upload_keystore")

android {
    namespace = "br.com.wish2friends"

    signingConfigs {
        if (uploadKeystore != null) {
            create("upload") {
                storeFile = file(uploadKeystore)
                storePassword = releaseInput("upload_keystore_password")
                keyAlias = releaseInput("upload_key_alias")
                keyPassword = releaseInput("upload_key_password")
            }
        }
    }

    defaultConfig {
        // Reversed site domain (ADR-0033). It can never change after the first Play Store upload.
        applicationId = "br.com.wish2friends"
        // Each upload to Play needs a higher versionCode; the release workflow passes the run number.
        versionCode = releaseInput("version_code")?.toInt() ?: 1
        versionName = "0.9.0"
        // Same origin as the website: the web app proxies /v1 to the API (ADR-0013).
        val apiBaseUrl = releaseInput("api_base_url") ?: "https://wish2friends.com.br/"
        require(apiBaseUrl.startsWith("https://") && apiBaseUrl.endsWith("/")) { "W2F_API_BASE_URL must be https://…/" }
        buildConfigField("String", "API_BASE_URL", "\"$apiBaseUrl\"")
        // Pools stay on the website for now. Turning this on changes the Play financial features answer (ADR-0044).
        buildConfigField("boolean", "POOLS_ENABLED", "false")
    }

    buildFeatures {
        buildConfig = true
    }

    buildTypes {
        debug {
            applicationIdSuffix = ".debug"
            // The emulator reaches the host's `pnpm dev` at 10.0.2.2.
            buildConfigField("String", "API_BASE_URL", "\"http://10.0.2.2:3000/\"")
        }
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            signingConfig = signingConfigs.findByName("upload")
        }
    }

    packaging {
        resources.excludes += "/META-INF/{AL2.0,LGPL2.1}"
    }
}

dependencies {
    implementation(project(":core:model"))
    implementation(project(":core:network"))
    implementation(project(":core:data"))
    implementation(project(":core:designsystem"))
    implementation(project(":feature:auth"))
    implementation(project(":feature:wishlist"))
    implementation(project(":feature:product"))
    implementation(project(":feature:friends"))
    implementation(project(":feature:pool"))
    implementation(project(":feature:stores"))
    implementation(project(":feature:giving"))

    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.activity.compose)
    implementation(libs.androidx.lifecycle.runtime.compose)
    implementation(libs.androidx.navigation.compose)
    implementation(libs.androidx.hilt.work)
    implementation(libs.kotlinx.serialization.json)
    implementation(libs.coil.compose)
    implementation(libs.coil.network.okhttp)

    testImplementation(libs.junit4)
}
