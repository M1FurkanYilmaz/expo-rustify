import * as fs from "fs";
import * as path from "path";
import { RustFunction } from "../withRustify";
import { toPascalCase, toSnakeCase } from "./index";

export async function generateBuildGradle(
  moduleDir: string,
  libraryName: string
) {
  const content = `apply plugin: 'com.android.library'
apply plugin: 'kotlin-android'

android {
    compileSdkVersion 34

    defaultConfig {
        minSdkVersion 23
        targetSdkVersion 34
        versionCode 1
        versionName "1.0"
    }

    // IMPORTANT: Tell Gradle where to find the .so files
    sourceSets {
        main {
            jniLibs.srcDirs = ['src/main/jniLibs']
        }
    }
}

dependencies {
    implementation project(':expo-modules-core')
    implementation "org.jetbrains.kotlin:kotlin-stdlib:1.8.0"
}
`;

  await fs.promises.writeFile(
    path.join(moduleDir, "android", "build.gradle"),
    content
  );
}

export async function generateAndroidModule(
  moduleDir: string,
  libraryName: string,
  functions: RustFunction[]
) {
  const className = toPascalCase(libraryName);
  const snakeName = toSnakeCase(libraryName);

  // Use the snake_case library name for the package
  const packageName = `expo.modules.${snakeName}`;

  const content = `package ${packageName}

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class ${className}Module : Module() {
  // JNI functions - must be private external
  ${functions.map((fn) => `private external fun ${fn.name}(${fn.params.map((p) => `${p.name}: String`).join(", ")}): String`).join("\n  ")}

  companion object {
    init {
      System.loadLibrary("${snakeName}")
    }
  }

  override fun definition() = ModuleDefinition {
    Name("${className}")

    ${functions
      .map(
        (
          fn
        ) => `AsyncFunction("${fn.name}") { ${fn.params.map((p) => `${p.name}: String`).join(", ")} ->
      ${fn.name}(${fn.params.map((p) => p.name).join(", ")})
    }`
      )
      .join("\n\n    ")}
  }
}
`;

  // Create the package directory structure
  const packageDir = path.join(
    moduleDir,
    "android/src/main/java",
    ...packageName.split(".")
  );

  await fs.promises.mkdir(packageDir, { recursive: true });

  await fs.promises.writeFile(
    path.join(packageDir, `${className}Module.kt`),
    content
  );
}
