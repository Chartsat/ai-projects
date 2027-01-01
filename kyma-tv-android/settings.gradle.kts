pluginManagement { repositories { google(); mavenCentral(); gradlePluginPortal() } }
dependencyResolutionManagement { repositories { google(); mavenCentral() } }
rootProject.name = "kyma-tv-android"
include(":app")
// Οι αποκωδικοποιητές ήχου του FFmpeg μπαίνουν μόνο αν τους έχει φτιάξει το tools/ffmpeg.sh.
if (file("ffmpeg/src/main/jni/ffmpeg/android-libs/armeabi-v7a").exists()) include(":ffmpeg")
