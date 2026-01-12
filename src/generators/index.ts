import * as fs from "fs";
import * as path from "path";
import { RustFunction } from "../withRustify";
import {
  generateExpoConfig,
  generateJavascriptEntry,
  generatePackageJson,
} from "./javascript";
import { generateIosModule, generatePodspec } from "./ios";
import { generateAndroidModule, generateBuildGradle } from "./android";
import { generateCargoToml, generateRustSource } from "./rust";
import { generateBuildScripts, generateGitignore } from "./scripts";

export async function generateModuleStructure(
  moduleDir: string,
  libraryName: string,
  functions: RustFunction[]
) {
  // Create base directories
  const dirs = [
    moduleDir,
    path.join(moduleDir, "src"), // Rust src
    path.join(moduleDir, "ios"),
    path.join(
      moduleDir,
      "android",
      "src",
      "main",
      "java",
      "expo",
      "modules",
      "rustify"
    ),
    path.join(moduleDir, "android", "src", "main", "jniLibs"),
    path.join(moduleDir, "scripts"),
  ];

  for (const dir of dirs) {
    await fs.promises.mkdir(dir, { recursive: true });
  }

  // 1. Common Configs
  await generatePackageJson(moduleDir, libraryName);
  await generateExpoConfig(moduleDir, libraryName);
  await generateGitignore(moduleDir);

  // 2. Rust
  await generateRustSource(moduleDir, libraryName, functions);
  await generateCargoToml(moduleDir, libraryName);
  await generateBuildScripts(moduleDir, libraryName);

  // 3. iOS (Swift + Podspec)
  await generateIosModule(moduleDir, libraryName, functions);
  await generatePodspec(moduleDir, libraryName);

  // 4. Android (Kotlin + Gradle)
  await generateAndroidModule(moduleDir, libraryName, functions);
  await generateBuildGradle(moduleDir, libraryName);

  // 5. JavaScript / TypeScript
  await generateJavascriptEntry(moduleDir, libraryName, functions);
}

// Helper to format strings
export function toPascalCase(str: string): string {
  return str
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join("");
}

export function toSnakeCase(str: string): string {
  return str.replace(/-/g, "_");
}
