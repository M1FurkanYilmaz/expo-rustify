import * as fs from "fs";
import * as path from "path";
import { toSnakeCase } from "./index";

export async function generateGitignore(moduleDir: string) {
  const content = `# Rust build artifacts
/target

# Build outputs
/ios/*.a
/ios/*.h
/android/src/main/jniLibs
/android/build

# Node
node_modules/

# OS
.DS_Store
`;
  await fs.promises.writeFile(path.join(moduleDir, ".gitignore"), content);
}

export async function generateBuildScripts(
  moduleDir: string,
  libraryName: string
) {
  const snakeName = toSnakeCase(libraryName);

  // --- iOS Build Script ---
  const iosScript = `
import { spawnSync } from "child_process";
import fs from "fs";
import path from "path";

const LIB_NAME = "lib${snakeName}.a";
const TARGETS = {
  "ios": "aarch64-apple-ios",
  "ios-sim": "aarch64-apple-ios-sim",
};

// 1. Determine Target (Default to Sim for safety, user can specify)
const args = process.argv.slice(2);
const mode = args.includes("--device") ? "ios" : "ios-sim";
const rustTarget = TARGETS[mode];

console.log(\`🛠️  Building for iOS (\${mode} -> \${rustTarget})...\`);

// 2. Cargo Build
const buildResult = spawnSync("cargo", ["build", "--release", "--target", rustTarget], {
  stdio: "inherit",
  env: { ...process.env } // Preserve env for path
});

if (buildResult.status !== 0) {
  console.error("❌ Cargo build failed");
  process.exit(1);
}

// 3. Move Artifacts
const src = path.join(process.cwd(), "target", rustTarget, "release", LIB_NAME);
const dest = path.join(process.cwd(), "ios", LIB_NAME);

if (fs.existsSync(src)) {
  fs.copyFileSync(src, dest);
  console.log(\`✅ Copied \${LIB_NAME} to ios/\`);
} else {
  console.error(\`❌ Could not find compiled library at \${src}\`);
  process.exit(1);
}
`;

  // --- Android Build Script ---
  const androidScript = `
import { spawnSync } from "child_process";
import fs from "fs";
import path from "path";

const LIB_NAME = "lib${snakeName}.so";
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
  console.log(\`   -> Target: \${rustTarget} (\${androidArch})\`);
  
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
    console.error(\`❌ Failed to build for \${rustTarget}\`);
    // We don't exit here to allow other arches to try building, or you can strictly exit
    process.exit(1);
  }

  // Copy .so file
  const src = path.join(process.cwd(), "target", rustTarget, "release", LIB_NAME);
  const dest = path.join(JNI_LIBS_DIR, androidArch, LIB_NAME);

  if (fs.existsSync(src)) {
    fs.copyFileSync(src, dest);
  } else {
    console.warn(\`⚠️  Warning: Could not find .so for \${rustTarget}\`);
  }
}

console.log("✅ Android build complete");
`;

  const scriptsDir = path.join(moduleDir, "scripts");
  // We already created the directory in index.ts, but let's be safe
  if (!fs.existsSync(scriptsDir)) fs.mkdirSync(scriptsDir, { recursive: true });

  await fs.promises.writeFile(path.join(scriptsDir, "build-ios.ts"), iosScript);
  await fs.promises.writeFile(
    path.join(scriptsDir, "build-android.ts"),
    androidScript
  );
}
