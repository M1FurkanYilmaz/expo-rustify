import { ConfigPlugin, withDangerousMod } from "@expo/config-plugins";
import * as fs from "fs";
import * as path from "path";
import { RustifyConfig } from "../withRustify";

export const withRustifyIos: ConfigPlugin<RustifyConfig> = (
  config,
  { libraryName }
) => {
  return withDangerousMod(config, [
    "ios",
    async (config) => {
      const projectRoot = config.modRequest.projectRoot;
      const platformRoot = config.modRequest.platformProjectRoot;
      const rustLibDir = path.join(projectRoot, libraryName);
      const snakeName = libraryName.replace(/-/g, "_");
      const className = toPascalCase(libraryName);

      // Copy Swift module to iOS project
      const swiftSrcPath = path.join(
        rustLibDir,
        "ios",
        `${className}Module.swift`
      );
      const swiftDestPath = path.join(platformRoot, `${className}Module.swift`);

      if (fs.existsSync(swiftSrcPath)) {
        await fs.promises.copyFile(swiftSrcPath, swiftDestPath);
        console.log(`✅ Copied Swift module to iOS project`);
      }

      // Copy Rust static library
      const libPath = path.join(rustLibDir, "ios", `lib${snakeName}.a`);
      const libDestPath = path.join(platformRoot, `lib${snakeName}.a`);

      if (fs.existsSync(libPath)) {
        await fs.promises.copyFile(libPath, libDestPath);
        console.log(`✅ Copied Rust library to iOS project`);
      }

      // Copy header file
      const headerPath = path.join(rustLibDir, "ios", `${snakeName}.h`);
      const headerDestPath = path.join(platformRoot, `${snakeName}.h`);

      if (fs.existsSync(headerPath)) {
        await fs.promises.copyFile(headerPath, headerDestPath);
        console.log(`✅ Copied header file to iOS project`);
      }

      // Create bridging header if needed
      const bridgingHeaderPath = path.join(
        platformRoot,
        `${config.modRequest.projectName}-Bridging-Header.h`
      );

      let bridgingContent = "";
      if (fs.existsSync(bridgingHeaderPath)) {
        bridgingContent = await fs.promises.readFile(
          bridgingHeaderPath,
          "utf8"
        );
      }

      const importStatement = `#import "${snakeName}.h"`;
      if (!bridgingContent.includes(importStatement)) {
        bridgingContent += `\n${importStatement}\n`;
        await fs.promises.writeFile(bridgingHeaderPath, bridgingContent);
        console.log(`✅ Updated bridging header`);
      }

      // Generate Podspec
      await generatePodspec(rustLibDir, libraryName, snakeName);

      return config;
    },
  ]);
};

async function generatePodspec(
  rustLibDir: string,
  libraryName: string,
  snakeName: string
) {
  const className = toPascalCase(libraryName);

  const podspecContent = `require 'json'

Pod::Spec.new do |s|
  s.name           = '${className}'
  s.version        = '1.0.0'
  s.summary        = '${libraryName} - Rust-powered Expo module'
  s.description    = 'A Rust library integrated with Expo'
  s.license        = 'MIT'
  s.author         = { 'Your Name' => 'your@email.com' }
  s.homepage       = 'https://github.com/yourusername/${libraryName}'
  s.platforms      = {
    :ios => '15.1',
    :tvos => '15.1'
  }
  s.swift_version  = '5.9'
  s.source         = { git: 'https://github.com/yourusername/${libraryName}' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
  }

  s.source_files = "ios/*.{h,m,mm,swift}"
  s.vendored_libraries = 'ios/lib${snakeName}.a'
end
`;

  await fs.promises.writeFile(
    path.join(rustLibDir, `${className}.podspec`),
    podspecContent
  );
}

function toPascalCase(str: string): string {
  return str
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join("");
}
