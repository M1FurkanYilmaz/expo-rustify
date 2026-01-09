import * as ConfigPlugins from "@expo/config-plugins";
import * as fs from "fs";
import * as path from "path";
import { withRustifyIos } from "./ios/withRustifyIos";
import { withRustifyAndroid } from "./android/withRustifyAndroid";

export interface RustFunction {
  name: string;
  params: Array<{ name: string; type: string }>;
  returnType: string;
}

export interface RustifyConfig {
  libraryName: string;
  functions: RustFunction[];
}

const withRustify = (config: any, options: any) => {
  const { libraryName, functions } = options;

  if (!libraryName) {
    throw new Error("[expo-rustify] libraryName is required in app.json");
  }

  // Generate the Rust library structure in the project folder
  config = ConfigPlugins.withDangerousMod(config, [
    "ios",
    async (config) => {
      const projectRoot = config.modRequest.projectRoot;
      await generateRustLibrary(projectRoot, libraryName, functions);
      return config;
    },
  ]);

  // Apply iOS configuration
  config = withRustifyIos(config, { libraryName, functions });

  // Apply Android configuration
  config = withRustifyAndroid(config, { libraryName, functions });

  return config;
};

async function generateRustLibrary(
  projectRoot: string,
  libraryName: string,
  functions: RustFunction[]
) {
  const rustLibDir = path.join(projectRoot, libraryName);

  // Create directory structure
  await fs.promises.mkdir(rustLibDir, { recursive: true });
  await fs.promises.mkdir(path.join(rustLibDir, "src"), { recursive: true });
  await fs.promises.mkdir(path.join(rustLibDir, "ios"), { recursive: true });
  await fs.promises.mkdir(path.join(rustLibDir, "android"), {
    recursive: true,
  });
  await fs.promises.mkdir(path.join(rustLibDir, "scripts"), {
    recursive: true,
  });

  // Generate Rust source code
  await generateRustSource(rustLibDir, functions);

  // Generate Cargo.toml
  await generateCargoToml(rustLibDir, libraryName);

  // Generate iOS module
  await generateIosModule(rustLibDir, libraryName, functions);

  // Generate Android module
  await generateAndroidModule(rustLibDir, libraryName, functions);

  // Generate TypeScript exports
  await generateTypeScriptExports(rustLibDir, libraryName, functions);

  // Generate build scripts
  await generateBuildScripts(rustLibDir, libraryName);

  // Generate package.json
  await generatePackageJson(rustLibDir, libraryName);

  console.log(`✅ [expo-rustify] Generated Rust library at ${rustLibDir}`);
}

async function generateRustSource(
  rustLibDir: string,
  functions: RustFunction[]
) {
  const srcDir = path.join(rustLibDir, "src");

  // Generate lib.rs
  const libRsContent = generateLibRs(functions);
  await fs.promises.writeFile(path.join(srcDir, "lib.rs"), libRsContent);
}

function generateLibRs(functions: RustFunction[]): string {
  const functionImpls = functions
    .map((fn) => {
      const params = fn.params
        .map((p) => `${p.name}: ${mapTypeToRust(p.type)}`)
        .join(", ");

      return `
#[unsafe(no_mangle)]
pub unsafe extern "C" fn ${fn.name}(${params}) -> *const std::os::raw::c_char {
    // Your implementation here
    let result = "Hello from ${fn.name}!";
    CString::new(result).unwrap().into_raw()
}`;
    })
    .join("\n");

  const androidBindings = functions
    .map((fn) => {
      const jniParams = fn.params
        .map((p) => `${p.name}: ${mapTypeToJni(p.type)}`)
        .join(", ");

      const rustParams = fn.params
        .map((p) => {
          if (p.type === "string") {
            return `
        let r_${p.name}: String = env.get_string(&${p.name}).unwrap().into();
        let c_${p.name} = CString::new(r_${p.name}).unwrap();`;
          }
          return "";
        })
        .join("\n");

      const callParams = fn.params
        .map((p) => {
          if (p.type === "string") return `c_${p.name}.as_ptr()`;
          return p.name;
        })
        .join(", ");

      return `
    #[unsafe(no_mangle)]
    pub unsafe extern "C" fn Java_expo_modules_rustify_ExpoRustifyModule_${fn.name}(
        mut env: JNIEnv,
        _class: JClass,
        ${jniParams}
    ) -> jstring {
        ${rustParams}
        let result_ptr = ${fn.name}(${callParams});
        rust_ptr_to_jstring(&mut env, result_ptr)
    }`;
    })
    .join("\n");

  return `use std::ffi::{CStr, CString};

${functionImpls}

#[unsafe(no_mangle)]
pub unsafe extern "C" fn free_string(ptr: *mut std::os::raw::c_char) {
    if !ptr.is_null() {
        unsafe {
            let _ = CString::from_raw(ptr);
        }
    }
}

#[cfg(target_os = "android")]
pub mod android {
    use crate::*;
    use jni::JNIEnv;
    use jni::objects::{JClass, JString};
    use jni::sys::jstring;
    use std::ffi::{CStr, CString};

    unsafe fn rust_ptr_to_jstring(env: &mut JNIEnv, ptr: *const std::os::raw::c_char) -> jstring {
        if ptr.is_null() {
            return env.new_string("").unwrap().into_raw();
        }
        let c_str = CStr::from_ptr(ptr);
        let output = env.new_string(c_str.to_str().unwrap_or("")).unwrap();
        free_string(ptr as *mut std::os::raw::c_char);
        output.into_raw()
    }

    ${androidBindings}
}
`;
}

async function generateCargoToml(rustLibDir: string, libraryName: string) {
  const snakeName = libraryName.replace(/-/g, "_");
  const content = `[package]
name = "${snakeName}"
version = "0.1.0"
edition = "2021"

[lib]
crate-type = ["staticlib", "cdylib"]

[dependencies]
jni = "0.21.1"
`;

  await fs.promises.writeFile(path.join(rustLibDir, "Cargo.toml"), content);
}

async function generateIosModule(
  rustLibDir: string,
  libraryName: string,
  functions: RustFunction[]
) {
  const className = toPascalCase(libraryName);
  const snakeName = libraryName.replace(/-/g, "_");

  const functionDefs = functions
    .map((fn) => {
      const params = fn.params
        .map((p) => `${p.name}: ${mapTypeToSwift(p.type)}`)
        .join(", ");

      return `    AsyncFunction("${fn.name}") { (${params}) -> String in
      return self.rustToString(${fn.name}(${fn.params.map((p) => p.name).join(", ")}))
    }`;
    })
    .join("\n\n");

  const content = `import ExpoModulesCore

public class ${className}Module: Module {
  func rustToString(_ ptr: UnsafePointer<Int8>?) -> String {
    guard let ptr = ptr else { return "" }
    let result = String(cString: ptr)
    free_string(UnsafeMutablePointer(mutating: ptr))
    return result
  }

  public func definition() -> ModuleDefinition {
    Name("${className}")

${functionDefs}
  }
}
`;

  await fs.promises.writeFile(
    path.join(rustLibDir, "ios", `${className}Module.swift`),
    content
  );

  // Generate module map and header
  const headerContent = `#ifndef ${snakeName}_h
#define ${snakeName}_h

#include <stdint.h>

// Forward declarations - will be generated by cbindgen
${functions
  .map((fn) => {
    const params = fn.params.map((p) => `const char* ${p.name}`).join(", ");
    return `extern const char* ${fn.name}(${params});`;
  })
  .join("\n")}

extern void free_string(char* ptr);

#endif
`;

  await fs.promises.writeFile(
    path.join(rustLibDir, "ios", `${snakeName}.h`),
    headerContent
  );
}

async function generateAndroidModule(
  rustLibDir: string,
  libraryName: string,
  functions: RustFunction[]
) {
  const className = toPascalCase(libraryName);
  const snakeName = libraryName.replace(/-/g, "_");

  const externalFunctions = functions
    .map((fn) => {
      const params = fn.params
        .map((p) => `${p.name}: ${mapTypeToKotlin(p.type)}`)
        .join(", ");
      return `  private external fun ${fn.name}(${params}): String`;
    })
    .join("\n");

  const asyncFunctions = functions
    .map((fn) => {
      const params = fn.params
        .map((p) => `${p.name}: ${mapTypeToKotlin(p.type)}`)
        .join(", ");
      const callParams = fn.params.map((p) => p.name).join(", ");
      return `    AsyncFunction("${fn.name}") { ${params} ->
      ${fn.name}(${callParams})
    }`;
    })
    .join("\n\n");

  const content = `package expo.modules.rustify

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class ${className}Module : Module() {
${externalFunctions}

  companion object {
    init {
      System.loadLibrary("${snakeName}")
    }
  }

  override fun definition() = ModuleDefinition {
    Name("${className}")

${asyncFunctions}
  }
}
`;

  await fs.promises.mkdir(
    path.join(
      rustLibDir,
      "android",
      "src",
      "main",
      "java",
      "expo",
      "modules",
      "rustify"
    ),
    { recursive: true }
  );

  await fs.promises.writeFile(
    path.join(
      rustLibDir,
      "android",
      "src",
      "main",
      "java",
      "expo",
      "modules",
      "rustify",
      `${className}Module.kt`
    ),
    content
  );
}

async function generateTypeScriptExports(
  rustLibDir: string,
  libraryName: string,
  functions: RustFunction[]
) {
  const className = toPascalCase(libraryName);

  const functionDeclarations = functions
    .map((fn) => {
      const params = fn.params
        .map((p) => `${p.name}: ${mapTypeToTypeScript(p.type)}`)
        .join(", ");
      return `  ${fn.name}(${params}): Promise<${mapTypeToTypeScript(fn.returnType)}>;`;
    })
    .join("\n");

  const exportedFunctions = functions.map((fn) => fn.name).join(",\n  ");

  const content = `import { NativeModule, requireNativeModule } from "expo";

declare class ${className}Module extends NativeModule {
${functionDeclarations}
}

const ${className} = requireNativeModule<${className}Module>("${className}");

export const {
  ${exportedFunctions}
} = ${className};

export default ${className};
`;

  await fs.promises.writeFile(path.join(rustLibDir, "index.ts"), content);
}

async function generateBuildScripts(rustLibDir: string, libraryName: string) {
  const snakeName = libraryName.replace(/-/g, "_");

  // iOS build script
  const iosBuildScript = `import path from "path";
import fs from "fs";
import { spawnSync } from "child_process";

const TARGETS = {
  ios: "aarch64-apple-ios",
  "ios-sim": "aarch64-apple-ios-sim",
};

const LIB_NAME = "lib${snakeName}.a";
const HEADER_NAME = "${snakeName}.h";

function cargoBuild(target: string) {
  console.log(\`Compiling for \${target}...\`);
  const result = spawnSync("cargo", ["build", "--release", "--target", target], {
    stdio: "inherit",
  });

  if (result.status !== 0) {
    console.error(\`Failed to compile for \${target}\`);
    process.exit(1);
  }
}

function getTarget() {
  const args = process.argv.slice(2);
  const targetKey = (args[0] ?? "").replace("--target=", "");
  if (targetKey === "ios" || targetKey === "ios-sim") {
    return targetKey;
  }
  console.warn("⚠️ No target specified. Defaulting to 'ios-sim'");
  return "ios-sim";
}

function main() {
  const targetKey = getTarget();
  const rustTarget = TARGETS[targetKey as keyof typeof TARGETS];
  console.log(\`🚀 Building for: \${targetKey} (\${rustTarget})\`);

  const rootDir = process.cwd();
  
  cargoBuild(rustTarget);

  console.log("📝 Generating C headers...");
  spawnSync("cbindgen", ["--lang", "c", "--crate", "${snakeName}", "--output", HEADER_NAME], {
    stdio: "inherit",
  });

  const destDir = path.join(rootDir, "ios");
  const srcLibPath = path.join(rootDir, "target", rustTarget, "release", LIB_NAME);
  const srcHeaderPath = path.join(rootDir, HEADER_NAME);

  if (!fs.existsSync(destDir)) {
    fs.mkdirSync(destDir, { recursive: true });
  }

  if (fs.existsSync(srcLibPath)) {
    fs.copyFileSync(srcLibPath, path.join(destDir, LIB_NAME));
    console.log(\`✅ Copied library to ios/\${LIB_NAME}\`);
  } else {
    console.error(\`❌ Library not found at \${srcLibPath}\`);
    process.exit(1);
  }

  if (fs.existsSync(srcHeaderPath)) {
    fs.copyFileSync(srcHeaderPath, path.join(destDir, HEADER_NAME));
    console.log(\`✅ Copied headers to ios/\${HEADER_NAME}\`);
  }

  console.log("✨ iOS build complete!");
}

main();
`;

  await fs.promises.writeFile(
    path.join(rustLibDir, "scripts", "build-ios.ts"),
    iosBuildScript
  );

  // Android build script
  const androidBuildScript = `import path from "path";
import fs from "fs";
import { spawnSync } from "child_process";

const TARGET_TO_DESTINATION = {
  "aarch64-linux-android": "arm64-v8a",
  "armv7-linux-androideabi": "armeabi-v7a",
  "i686-linux-android": "x86",
  "x86_64-linux-android": "x86_64",
} as const;

const LIB_NAME = "lib${snakeName}.so";

function build(target: string) {
  console.log(\`Building for target: \${target}\`);
  const result = spawnSync(
    "cargo",
    ["ndk", "--target", target, "--platform", "31", "build", "--release"],
    {
      stdio: "inherit",
      env: { ...process.env },
    }
  );

  if (result.status !== 0) {
    console.error(\`Failed to build for \${target}\`);
    process.exit(1);
  }
}

function main() {
  console.log("🚀 Starting Android Build Process...");
  const rootDir = process.cwd();

  Object.keys(TARGET_TO_DESTINATION).forEach(build);

  console.log("📂 Copying binaries to android/src/main/jniLibs...");

  Object.entries(TARGET_TO_DESTINATION).forEach(([target, architecture]) => {
    const sourcePath = path.join(rootDir, "target", target, "release", LIB_NAME);

    const architectureDestDir = path.join(
      rootDir,
      "android",
      "src",
      "main",
      "jniLibs",
      architecture
    );

    if (!fs.existsSync(architectureDestDir)) {
      fs.mkdirSync(architectureDestDir, { recursive: true });
    }

    const destPath = path.join(architectureDestDir, LIB_NAME);

    if (fs.existsSync(sourcePath)) {
      fs.copyFileSync(sourcePath, destPath);
      console.log(\`✅ Copied \${architecture}\`);
    } else {
      console.error(\`❌ Could not find binary at \${sourcePath}\`);
    }
  });

  console.log("✨ Android build complete!");
}

main();
`;

  await fs.promises.writeFile(
    path.join(rustLibDir, "scripts", "build-android.ts"),
    androidBuildScript
  );
}

async function generatePackageJson(rustLibDir: string, libraryName: string) {
  const content = {
    name: libraryName,
    version: "1.0.0",
    main: "index.ts",
    scripts: {
      "build:ios": "cd .. && tsx ./${libraryName}/scripts/build-ios.ts",
      "build:android": "cd .. && tsx ./${libraryName}/scripts/build-android.ts",
      "build:all": "npm run build:ios && npm run build:android",
    },
  };

  await fs.promises.writeFile(
    path.join(rustLibDir, "package.json"),
    JSON.stringify(content, null, 2)
  );
}

// Helper functions
function toPascalCase(str: string): string {
  return str
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join("");
}

function mapTypeToRust(type: string): string {
  const typeMap: Record<string, string> = {
    string: "*const std::os::raw::c_char",
    number: "f64",
    boolean: "bool",
  };
  return typeMap[type] || type;
}

function mapTypeToSwift(type: string): string {
  const typeMap: Record<string, string> = {
    string: "String",
    number: "Double",
    boolean: "Bool",
  };
  return typeMap[type] || type;
}

function mapTypeToKotlin(type: string): string {
  const typeMap: Record<string, string> = {
    string: "String",
    number: "Double",
    boolean: "Boolean",
  };
  return typeMap[type] || type;
}

function mapTypeToTypeScript(type: string): string {
  const typeMap: Record<string, string> = {
    string: "string",
    number: "number",
    boolean: "boolean",
  };
  return typeMap[type] || type;
}

function mapTypeToJni(type: string): string {
  const typeMap: Record<string, string> = {
    string: "JString",
    number: "jdouble",
    boolean: "jboolean",
  };
  return typeMap[type] || type;
}

export default withRustify;
