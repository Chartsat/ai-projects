// Το module decoder_ffmpeg του Media3, όπως το δημοσιεύει η Google μόνο ως πηγαίο κώδικα. Τα αρχεία του τα φέρνει το tools/ffmpeg.sh.
plugins { id("com.android.library") }
android {
    namespace = "androidx.media3.decoder.ffmpeg"; compileSdk = 36; defaultConfig { minSdk = 23; consumerProguardFiles("proguard-rules.txt"); ndk { abiFilters += listOf("armeabi-v7a", "arm64-v8a", "x86") } }
    externalNativeBuild { cmake { path = file("src/main/jni/CMakeLists.txt"); version = "3.22.1" } }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_1_8; targetCompatibility = JavaVersion.VERSION_1_8 }
}
dependencies { api("androidx.media3:media3-decoder:1.11.2"); implementation("androidx.media3:media3-exoplayer:1.11.2"); implementation("androidx.annotation:annotation:1.9.1"); compileOnly("org.checkerframework:checker-qual:3.43.0"); compileOnly("com.google.code.findbugs:jsr305:3.0.2") }
