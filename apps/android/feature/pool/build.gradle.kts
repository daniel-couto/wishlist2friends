plugins {
    id("w2f.android.feature")
}

android {
    namespace = "br.com.wish2friends.feature.pool"
}

dependencies {
    implementation(libs.zxing.core)
}
