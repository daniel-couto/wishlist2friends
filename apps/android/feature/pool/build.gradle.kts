plugins {
    id("w2f.android.feature")
}

android {
    namespace = "app.wishlist2friends.feature.pool"
}

dependencies {
    implementation(libs.zxing.core)
}
