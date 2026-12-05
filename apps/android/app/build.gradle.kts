plugins {
    id("w2f.android.application")
    id("w2f.hilt")
    alias(libs.plugins.kotlin.serialization)
}

android {
    namespace = "app.wishlist2friends"

    defaultConfig {
        // Provisional: confirm before the first Play Store upload, it can never change afterwards.
        applicationId = "app.wishlist2friends"
        versionCode = 1
        versionName = "0.4.0"
        // Same origin as the website: the web app proxies /v1 to the API (ADR-0013).
        buildConfigField("String", "API_BASE_URL", "\"https://wishlist2friends.example/\"")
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
