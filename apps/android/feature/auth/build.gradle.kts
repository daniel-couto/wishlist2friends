plugins {
    id("w2f.android.feature")
}

android {
    namespace = "br.com.wish2friends.feature.auth"
}

dependencies {
    implementation(libs.androidx.credentials)
    implementation(libs.androidx.credentials.play.services)
    implementation(libs.googleid)
}
