plugins {
    id("w2f.jvm.library")
}

dependencies {
    testImplementation(libs.konsist)
}

// Konsist reads the source tree, so these tests must rerun whenever any module's code changes.
tasks.withType<Test>().configureEach {
    outputs.upToDateWhen { false }
}
