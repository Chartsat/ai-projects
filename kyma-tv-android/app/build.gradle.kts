plugins { id("com.android.application"); kotlin("android") }

val media3 = "1.11.2"
val version = Regex("VERSION = \"([\\d.]+)\"").find(file("../core/tv/kyma/App.kt").readText())!!.groupValues[1]
val langs = tasks.register<Copy>("langs") { from("../../kyma-tv/lang"); into(layout.buildDirectory.dir("shared/lang")) }

android {
    namespace = "tv.kyma.android"; compileSdk = 36
    defaultConfig {
        applicationId = "gr.kyma.tv"; minSdk = 23; targetSdk = 35; versionName = version; versionCode = version.split(".").fold(0) { a, x -> a * 100 + x.toInt() }
        ndk { abiFilters += listOf("armeabi-v7a", "arm64-v8a", "x86") }
    }
    sourceSets["main"].apply { kotlin.srcDirs("src/main/kotlin", "../core"); assets.srcDirs("../core/assets", layout.buildDirectory.dir("shared")) }
    // Το κλειδί υπογραφής δεν είναι στο GitHub. Χωρίς αυτό βγαίνει ανυπόγραφο APK.
    val key = System.getenv("KYMA_KEYSTORE")
    if (key != null) signingConfigs.create("own") { storeFile = file(key); storePassword = System.getenv("KYMA_PASSWORD"); keyAlias = "kyma"; keyPassword = System.getenv("KYMA_PASSWORD") }
    buildTypes { release { isMinifyEnabled = true; isShrinkResources = true; proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "rules.pro"); if (key != null) signingConfig = signingConfigs["own"] } }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_1_8; targetCompatibility = JavaVersion.VERSION_1_8 }
    packaging { resources.excludes += setOf("META-INF/*.version", "META-INF/*.kotlin_module", "kotlin/**", "DebugProbesKt.bin"); jniLibs.useLegacyPackaging = true }
    lint { checkReleaseBuilds = false; abortOnError = false }
}
kotlin { compilerOptions { jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_1_8); freeCompilerArgs.add("-Xsuppress-version-warnings") } }
tasks.named("preBuild") { dependsOn(langs) }

dependencies {
    implementation("androidx.media3:media3-exoplayer:$media3")
    implementation("androidx.media3:media3-exoplayer-hls:$media3")
    implementation("androidx.media3:media3-exoplayer-dash:$media3")
    implementation("androidx.media3:media3-exoplayer-rtsp:$media3")
    implementation("androidx.media3:media3-ui:$media3")
    findProject(":ffmpeg")?.let { implementation(it) }
}
