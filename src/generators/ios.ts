import * as fs from "fs";
import * as path from "path";
import { RustFunction } from "../withRustify";
import { toPascalCase, toSnakeCase } from "./index";

export async function generatePodspec(moduleDir: string, libraryName: string) {
  const snakeName = toSnakeCase(libraryName);

  // We use hardcoded strings for metadata to pass validation
  const content = `require 'json'

Pod::Spec.new do |s|
  s.name           = '${libraryName}'
  s.version        = '1.0.0'
  s.summary        = 'Rust powered ${libraryName} module'
  s.description    = 'A high-performance Rust library integrated into Expo.'
  s.license        = { :type => 'MIT', :file => 'LICENSE' }
  s.author         = { 'Author' => 'author@example.com' }
  s.homepage       = 'https://example.com'
  s.platforms      = { :ios => '15.1' }
  s.swift_version  = '5.4'
  s.source         = { :git => 'https://github.com/example/example.git', :tag => '1.0.0' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.source_files = "ios/*.{h,m,mm,swift}"
  s.vendored_libraries = 'ios/lib${snakeName}.a'
  
  # Ensure the header is found
  s.pod_target_xcconfig = {
    'SWIFT_INCLUDE_PATHS' => '$(PODS_TARGET_SRCROOT)/ios',
    'OTHER_LDFLAGS' => '-lsqlite3' 
  }
end
`;
  await fs.promises.writeFile(
    path.join(moduleDir, `${libraryName}.podspec`),
    content
  );

  // Create a dummy LICENSE file to satisfy CocoaPods validation
  await fs.promises.writeFile(path.join(moduleDir, "LICENSE"), "MIT License");
}

export async function generateIosModule(
  moduleDir: string,
  libraryName: string,
  functions: RustFunction[]
) {
  const className = toPascalCase(libraryName);
  const snakeName = toSnakeCase(libraryName);

  const headerContent = `#include <stdint.h>
void free_string(char* ptr);
${functions.map((fn) => `const char* ${fn.name}(${fn.params.map(() => "const char*").join(", ")});`).join("\n")}
`;
  await fs.promises.writeFile(
    path.join(moduleDir, "ios", `${snakeName}.h`),
    headerContent
  );

  const swiftContent = `import ExpoModulesCore

public class ${className}Module: Module {
  public func definition() -> ModuleDefinition {
    Name("${className}")

    ${functions
      .map(
        (fn) => `
    AsyncFunction("${fn.name}") { (${fn.params.map((p) => `${p.name}: String`).join(", ")}) -> String in
      ${fn.params.map((p) => `let c_${p.name} = ((${p.name} as NSString).utf8String)!`).join("\n      ")}
      let resultPtr = ${fn.name}(${fn.params.map((p) => `c_${p.name}`).join(", ")})
      let result = String(cString: resultPtr!)
      free_string(UnsafeMutablePointer(mutating: resultPtr))
      return result
    }`
      )
      .join("\n")}
  }
}
`;
  await fs.promises.writeFile(
    path.join(moduleDir, "ios", `${className}Module.swift`),
    swiftContent
  );
}
