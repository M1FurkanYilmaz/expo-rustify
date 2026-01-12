import * as fs from "fs";
import * as path from "path";
import { RustFunction } from "../withRustify";
import { toPascalCase } from "./index";

export async function generateRustSource(
  moduleDir: string,
  libraryName: string, // ADD THIS PARAMETER
  functions: RustFunction[]
) {
  const srcDir = path.join(moduleDir, "src");
  const libRsContent = generateLibRs(libraryName, functions); // PASS libraryName
  await fs.promises.writeFile(path.join(srcDir, "lib.rs"), libRsContent);
}

export async function generateCargoToml(
  moduleDir: string,
  libraryName: string
) {
  const content = `[package]
name = "${libraryName.replace(/-/g, "_")}"
version = "0.1.0"
edition = "2021"

[lib]
crate-type = ["staticlib", "cdylib"]

[dependencies]
jni = "0.21.1"
libc = "0.2"
`;
  await fs.promises.writeFile(path.join(moduleDir, "Cargo.toml"), content);
}

function generateLibRs(libraryName: string, functions: RustFunction[]): string {
  const className = toPascalCase(libraryName);

  // 1. Generate standard C-ABI functions (for iOS)
  const iosImpls = functions
    .map((fn) => {
      const params = fn.params
        .map((p) => `${p.name}: *const std::os::raw::c_char`)
        .join(", ");
      const paramConversions = fn.params
        .map(
          (p) => `
    let _${p.name}_str = unsafe { std::ffi::CStr::from_ptr(${p.name}) }.to_str().unwrap();`
        )
        .join("");

      return `
#[no_mangle]
pub extern "C" fn ${fn.name}(${params}) -> *mut std::os::raw::c_char {
${paramConversions}
    // TODO: User implementation goes here
    let result = format!("Rust: Processed {} args", "${fn.params.length}"); 
    std::ffi::CString::new(result).unwrap().into_raw()
}`;
    })
    .join("\n");

  // 2. Generate JNI bindings (for Android)
  const androidImpls = functions
    .map((fn) => {
      const jniFuncName = fn.name.replace(/_/g, "_1"); // Escape underscores for JNI
      const jniParams = fn.params
        .map((p) => `${p.name}: jni::objects::JString`)
        .join(", ");
      const paramConversions = fn.params
        .map(
          (p) => `
        let ${p.name}_str: String = env.get_string(&${p.name}).expect("Couldn't get java string!").into();`
        )
        .join("");

      // FIXED: Use actual className instead of hardcoded "Module"
      return `
    #[no_mangle]
    pub extern "C" fn Java_expo_modules_rustify_${className}Module_${jniFuncName}(
        mut env: JNIEnv,
        _class: JClass,
        ${jniParams}
    ) -> jstring {
${paramConversions}
        // Call the core logic (simplified for template)
        let output = format!("Rust JNI: ${fn.name} called");
        let output_c = std::ffi::CString::new(output).unwrap();
        env.new_string(output_c.to_str().unwrap()).expect("Couldn't create java string!").into_raw()
    }`;
    })
    .join("\n");

  return `use std::ffi::{CStr, CString};
use std::os::raw::c_char;

// --- Shared Helper: Free Memory ---

#[no_mangle]
pub extern "C" fn free_string(ptr: *mut c_char) {
    if !ptr.is_null() {
        unsafe {
            let _ = CString::from_raw(ptr);
        }
    }
}

// --- iOS / C Implementation ---

${iosImpls}

// --- Android / JNI Implementation ---

#[cfg(target_os = "android")]
#[allow(non_snake_case)]
pub mod android {
    use super::*;
    use jni::JNIEnv;
    use jni::objects::{JClass, JString};
    use jni::sys::jstring;

${androidImpls}
}
`;
}
