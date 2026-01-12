
import { spawnSync } from "child_process";
import fs from "fs";
import path from "path";

const LIB_NAME = "libsearch_engine.so";
const JNI_LIBS_DIR = path.join(process.cwd(), "android", "src", "main", "jniLibs");

// Map Rust targets to Android NDK architectures
const TARGETS = {
  "aarch64-linux-android": "arm64-v8a",
  "armv7-linux-androideabi": "armeabi-v7a",
  "x86_64-linux-android": "x86_64",
  "i686-linux-android": "x86",
};

console.log("🛠️  Building for Android...");

// Ensure output dirs exist
Object.values(TARGETS).forEach(arch => {
  fs.mkdirSync(path.join(JNI_LIBS_DIR, arch), { recursive: true });
});

// Build for each target
for (const [rustTarget, androidArch] of Object.entries(TARGETS)) {
  console.log(`   -> Target: ${rustTarget} (${androidArch})`);
  
  // Note: This requires 'cargo-ndk' to be installed on the user's machine
  // We use cargo-ndk because it handles the complicated linker flags for Android automatically.
  const result = spawnSync("cargo", [
    "ndk", 
    "--target", rustTarget, 
    "--platform", "23", 
    "build", 
    "--release"
  ], { stdio: "inherit" });

  if (result.status !== 0) {
    console.error(`❌ Failed to build for ${rustTarget}`);
    // We don't exit here to allow other arches to try building, or you can strictly exit
    process.exit(1);
  }

  // Copy .so file
  const src = path.join(process.cwd(), "target", rustTarget, "release", LIB_NAME);
  const dest = path.join(JNI_LIBS_DIR, androidArch, LIB_NAME);

  if (fs.existsSync(src)) {
    fs.copyFileSync(src, dest);
  } else {
    console.warn(`⚠️  Warning: Could not find .so for ${rustTarget}`);
  }
}

console.log("✅ Android build complete");
