plugins {
    id("w2f.android.library")
}

android {
    namespace = "br.com.wish2friends.core.testing"
}

dependencies {
    api(project(":core:data"))
    api(project(":core:model"))
    api(libs.junit4)
    api(libs.kotlinx.coroutines.test)
    api(libs.turbine)
}
