plugins {
    id("w2f.android.feature")
}

android {
    namespace = "br.com.wish2friends.feature.product"
}

dependencies {
    implementation(libs.androidx.activity.compose)
    implementation(libs.coil.compose)
}
