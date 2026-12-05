plugins {
    id("w2f.android.library")
    id("w2f.android.compose")
}

android {
    namespace = "app.wishlist2friends.core.designsystem"
}

dependencies {
    api(project(":core:model"))
    implementation(libs.coil.compose)
    implementation(libs.coil.network.okhttp)
}
