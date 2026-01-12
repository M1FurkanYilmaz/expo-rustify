
import { spawnSync } from "child_process";
import fs from "fs";
import path from "path";

const LIB_NAME = "libsearch_engine.a";
const TARGETS = {
  "ios": "aarch64-apple-ios",
  "ios-sim": "aarch64-apple-ios-sim",
};

// 1. Determine Target (Default to Sim for safety, user can specify)
const args = process.argv.slice(2);
const mode = args.includes("--device") ? "ios" : "ios-sim";
const rustTarget = TARGETS[mode];

console.log(`🛠️  Building for iOS (${mode} -> ${rustTarget})...`);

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
  console.log(`✅ Copied ${LIB_NAME} to ios/`);
} else {
  console.error(`❌ Could not find compiled library at ${src}`);
  process.exit(1);
}
