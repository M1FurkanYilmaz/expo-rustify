import { ConfigPlugin, withDangerousMod } from "@expo/config-plugins";
import * as fs from "fs";
import * as path from "path";
import { RustifyConfig } from "../withRustify";

export const withRustifyAndroid: ConfigPlugin<RustifyConfig> = (
  config,
  { libraryName }
) => {
  return withDangerousMod(config, [
    "android",
    async (config) => {
      const projectRoot = config.modRequest.projectRoot;
      const platformRoot = config.modRequest.platformProjectRoot;
      const rustLibDir = path.join(projectRoot, libraryName);
      const className = toPascalCase(libraryName);

      // Copy Kotlin module
      const kotlinSrcPath = path.join(
        rustLibDir,
        "android",
        "src",
        "main",
        "java",
        "expo",
        "modules",
        "rustify",
        `${className}Module.kt`
      );

      const kotlinDestDir = path.join(
        platformRoot,
        "app",
        "src",
        "main",
        "java",
        "expo",
        "modules",
        "rustify"
      );

      await fs.promises.mkdir(kotlinDestDir, { recursive: true });

      const kotlinDestPath = path.join(kotlinDestDir, `${className}Module.kt`);

      if (fs.existsSync(kotlinSrcPath)) {
        await fs.promises.copyFile(kotlinSrcPath, kotlinDestPath);
        console.log(`✅ Copied Kotlin module to Android project`);
      }

      // Copy JNI libraries
      const jniSrcDir = path.join(
        rustLibDir,
        "android",
        "src",
        "main",
        "jniLibs"
      );

      const jniDestDir = path.join(
        platformRoot,
        "app",
        "src",
        "main",
        "jniLibs"
      );

      if (fs.existsSync(jniSrcDir)) {
        await fs.promises.mkdir(jniDestDir, { recursive: true });

        // Copy all architectures
        const architectures = ["arm64-v8a", "armeabi-v7a", "x86", "x86_64"];

        for (const arch of architectures) {
          const srcArchDir = path.join(jniSrcDir, arch);
          const destArchDir = path.join(jniDestDir, arch);

          if (fs.existsSync(srcArchDir)) {
            await fs.promises.mkdir(destArchDir, { recursive: true });

            const files = await fs.promises.readdir(srcArchDir);
            for (const file of files) {
              await fs.promises.copyFile(
                path.join(srcArchDir, file),
                path.join(destArchDir, file)
              );
            }
            console.log(`✅ Copied ${arch} libraries`);
          }
        }
      }

      // Update build.gradle to register the module
      await updateBuildGradle(platformRoot, className);

      return config;
    },
  ]);
};

async function updateBuildGradle(platformRoot: string, className: string) {
  const buildGradlePath = path.join(platformRoot, "app", "build.gradle");

  if (!fs.existsSync(buildGradlePath)) {
    console.warn("⚠️ build.gradle not found, skipping module registration");
    return;
  }

  let buildGradleContent = await fs.promises.readFile(buildGradlePath, "utf8");

  // Check if module is already registered
  const moduleRegistration = `expo.modules.rustify.${className}Module`;
  if (buildGradleContent.includes(moduleRegistration)) {
    console.log("✅ Module already registered in build.gradle");
    return;
  }

  // Note: In a real implementation, you'd want to properly parse and modify the gradle file
  // This is a simplified version
  console.log(
    `⚠️ Please manually register the module: ${moduleRegistration} in your MainApplication.kt`
  );
}

function toPascalCase(str: string): string {
  return str
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join("");
}
