import { ConfigPlugin, withDangerousMod } from "@expo/config-plugins";
import * as fs from "fs";
import * as path from "path";
import { execSync } from "child_process";
import { generateModuleStructure } from "./generators";

export interface RustFunction {
  name: string;
  params: Array<{ name: string; type: string }>;
  returnType: string;
}

export interface RustifyConfig {
  libraryName: string;
  functions: RustFunction[];
}

const withRustify: ConfigPlugin<RustifyConfig> = (config, options) => {
  const { libraryName, functions } = options;

  return withDangerousMod(config, [
    "android", // Hook into a safe point in the prebuild process
    async (config) => {
      const projectRoot = config.modRequest.projectRoot;
      const moduleDir = path.join(projectRoot, "modules", libraryName);

      // 1. Generate Files
      if (!fs.existsSync(moduleDir) || fs.readdirSync(moduleDir).length === 0) {
        console.log(`🚀 [expo-rustify] Generating module: ${libraryName}...`);
        await generateModuleStructure(moduleDir, libraryName, functions);
      }

      // 2. Automate Package.json Linking
      await ensureDependencyLinked(projectRoot, libraryName);

      // 3. Automate Rust Compilation
      // We check if the binary exists; if not, we build it.
      // This ensures the very first run works out of the box.
      await ensureRustBinariesBuilt(moduleDir, libraryName);

      return config;
    },
  ]);
};

export default withRustify;

/**
 * Adds the module to package.json dependencies and runs install if needed.
 */
async function ensureDependencyLinked(
  projectRoot: string,
  libraryName: string
) {
  const pkgJsonPath = path.join(projectRoot, "package.json");
  const pkgJson = JSON.parse(fs.readFileSync(pkgJsonPath, "utf-8"));

  const dependencyPath = `file:./modules/${libraryName}`;

  // Check if dependency exists and is correct
  if (pkgJson.dependencies?.[libraryName] === dependencyPath) {
    return; // Already linked
  }

  console.log(
    `🔗 [expo-rustify] Auto-linking ${libraryName} in package.json...`
  );

  pkgJson.dependencies = pkgJson.dependencies || {};
  pkgJson.dependencies[libraryName] = dependencyPath;

  fs.writeFileSync(pkgJsonPath, JSON.stringify(pkgJson, null, 2));

  // Determine package manager
  let cmd = "npm install";
  if (fs.existsSync(path.join(projectRoot, "yarn.lock"))) cmd = "yarn install";
  else if (fs.existsSync(path.join(projectRoot, "bun.lockb")))
    cmd = "bun install";
  else if (fs.existsSync(path.join(projectRoot, "pnpm-lock.yaml")))
    cmd = "pnpm install";

  console.log(`📦 [expo-rustify] Running '${cmd}' to register module...`);
  try {
    execSync(cmd, { stdio: "inherit", cwd: projectRoot });
  } catch (e) {
    console.error(
      "❌ Failed to auto-install dependencies. Please run install manually."
    );
  }
}

/**
 * Checks if the compiled Rust binaries exist. If not, runs the build scripts.
 */
async function ensureRustBinariesBuilt(moduleDir: string, libraryName: string) {
  const iosLib = path.join(
    moduleDir,
    "ios",
    `lib${libraryName.replace(/-/g, "_")}.a`
  );
  const androidLib = path.join(moduleDir, "android", "src", "main", "jniLibs");

  const missingIos = !fs.existsSync(iosLib);
  const missingAndroid = !fs.existsSync(androidLib);

  if (!missingIos && !missingAndroid) return;

  console.log(
    `🔨 [expo-rustify] Rust binaries missing. Building now (this takes a moment)...`
  );

  // We need to install the build script dependencies (tsx) inside the module first
  // if they haven't been installed yet.
  const nodeModules = path.join(moduleDir, "node_modules");
  if (!fs.existsSync(nodeModules)) {
    console.log(
      `   Installing build dependencies in modules/${libraryName}...`
    );
    execSync("npm install", { cwd: moduleDir, stdio: "ignore" });
  }

  try {
    if (missingIos) {
      console.log(`   Building iOS target...`);
      execSync("npm run build:ios", { cwd: moduleDir, stdio: "inherit" });
    }

    if (missingAndroid) {
      console.log(`   Building Android target...`);
      // Check if cargo-ndk exists
      try {
        execSync("cargo ndk --version", { stdio: "ignore" });
        execSync("npm run build:android", { cwd: moduleDir, stdio: "inherit" });
      } catch (e) {
        console.warn(
          "⚠️  Android build skipped: 'cargo-ndk' not found. Run 'cargo install cargo-ndk'"
        );
      }
    }

    console.log(`✅ [expo-rustify] Rust build complete.`);
  } catch (e) {
    console.error(`❌ [expo-rustify] Rust build failed. Check the logs above.`);
    throw new Error("Failed to build Rust library during prebuild.");
  }
}
