import * as fs from "fs";
import * as path from "path";
import { RustFunction } from "../withRustify";
import { toPascalCase, toSnakeCase } from "./index";

export async function generatePackageJson(
  moduleDir: string,
  libraryName: string
) {
  const content = {
    name: libraryName,
    version: "1.0.0",
    description: "Rust powered Expo Module",
    main: "index.ts",
    scripts: {
      "build:ios": "tsx scripts/build-ios.ts",
      "build:android": "tsx scripts/build-android.ts",
      "build:all": "npm run build:ios && npm run build:android",
    },
    peerDependencies: {
      expo: "*",
      react: "*",
      "react-native": "*",
    },
    devDependencies: {
      tsx: "^4.7.0",
    },
  };

  await fs.promises.writeFile(
    path.join(moduleDir, "package.json"),
    JSON.stringify(content, null, 2)
  );
}

export async function generateExpoConfig(
  moduleDir: string,
  libraryName: string
) {
  const className = toPascalCase(libraryName);
  const snakeName = toSnakeCase(libraryName);

  const config = {
    platforms: ["ios", "android"],
    ios: {
      // iOS uses just the class name
      modules: [`${className}Module`],
    },
    android: {
      // Android uses the full package path with snake_case package name
      modules: [`expo.modules.${snakeName}.${className}Module`],
    },
  };

  await fs.promises.writeFile(
    path.join(moduleDir, "expo-module.config.json"),
    JSON.stringify(config, null, 2)
  );
}

export async function generateJavascriptEntry(
  moduleDir: string,
  libraryName: string,
  functions: RustFunction[]
) {
  const className = toPascalCase(libraryName);

  const content = `import { requireNativeModule } from 'expo-modules-core';

// Ensure this string matches the Name() in Swift/Kotlin exactly
const NativeModule = requireNativeModule('${className}');

${functions
  .map(
    (fn) => `
export async function ${fn.name}(${fn.params.map((p) => `${p.name}: string`).join(", ")}): Promise<string> {
  return await NativeModule.${fn.name}(${fn.params.map((p) => p.name).join(", ")});
}
`
  )
  .join("\n")}
`;

  await fs.promises.writeFile(path.join(moduleDir, "index.ts"), content);
}
