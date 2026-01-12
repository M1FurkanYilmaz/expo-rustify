# DOESNT WORK YET

# expo-rustify

Easily integrate Rust libraries into your Expo React Native project with automatic native bindings generation.

## 🚀 Features

- **Dynamic Function Generation**: Define your Rust functions in `app.json`, and native bindings are auto-generated
- **Cross-Platform**: Works on both iOS and Android
- **Type-Safe**: Full TypeScript support with generated type definitions
- **Zero Boilerplate**: Automatically generates Swift, Kotlin, and TypeScript wrappers
- **Hot Reload Support**: Modify Rust code and rebuild without changing native files manually

## 📦 Installation

```bash
npm install expo-rustify
# or
yarn add expo-rustify
```

### Prerequisites

- Rust toolchain installed (`rustup`)
- For iOS: Xcode and `cbindgen` (`cargo install cbindgen`)
- For Android: `cargo-ndk` (`cargo install cargo-ndk`)
- Android NDK installed

## 🎯 Usage

### 1. Configure in `app.json`

```json
{
  "expo": {
    "plugins": [
      [
        "expo-rustify",
        {
          "libraryName": "my-rust-lib",
          "functions": [
            {
              "name": "hello_world",
              "params": [],
              "returnType": "string"
            },
            {
              "name": "add_numbers",
              "params": [
                { "name": "a", "type": "number" },
                { "name": "b", "type": "number" }
              ],
              "returnType": "string"
            },
            {
              "name": "greet",
              "params": [{ "name": "name", "type": "string" }],
              "returnType": "string"
            }
          ]
        }
      ]
    ]
  }
}
```

### 2. Run Prebuild

```bash
npx expo prebuild
```

This generates a complete Rust library structure in your project:

```
my-rust-lib/
├── src/
│   └── lib.rs              # Your Rust code here
├── ios/
│   ├── MyRustLibModule.swift
│   └── my_rust_lib.h
├── android/
│   └── src/main/java/expo/modules/rustify/
│       └── MyRustLibModule.kt
├── scripts/
│   ├── build-ios.ts
│   └── build-android.ts
├── Cargo.toml
├── index.ts                # TypeScript exports
└── package.json
```

### 3. Implement Your Rust Functions

Edit `my-rust-lib/src/lib.rs`:

```rust
use std::ffi::{CStr, CString};

#[unsafe(no_mangle)]
pub unsafe extern "C" fn hello_world() -> *const std::os::raw::c_char {
    let result = "Hello from Rust! 🦀";
    CString::new(result).unwrap().into_raw()
}

#[unsafe(no_mangle)]
pub unsafe extern "C" fn add_numbers(a: f64, b: f64) -> *const std::os::raw::c_char {
    let result = format!("Result: {}", a + b);
    CString::new(result).unwrap().into_raw()
}

#[unsafe(no_mangle)]
pub unsafe extern "C" fn greet(name: *const std::os::raw::c_char) -> *const std::os::raw::c_char {
    let c_str = unsafe { CStr::from_ptr(name) };
    let name_str = c_str.to_str().unwrap();
    let result = format!("Hello, {}! Welcome to Rust.", name_str);
    CString::new(result).unwrap().into_raw()
}

// Free string memory (automatically generated)
#[unsafe(no_mangle)]
pub unsafe extern "C" fn free_string(ptr: *mut std::os::raw::c_char) {
    if !ptr.is_null() {
        unsafe {
            let _ = CString::from_raw(ptr);
        }
    }
}

// Android JNI bindings (automatically generated)
#[cfg(target_os = "android")]
pub mod android {
    // ... auto-generated JNI code ...
}
```

### 4. Build the Rust Library

```bash
# For iOS
cd my-rust-lib
npm run build:ios

# For Android
npm run build:android

# Or both
npm run build:all
```

### 5. Use in Your React Native Code

```typescript
import { hello_world, add_numbers, greet } from './my-rust-lib';

export default function App() {
  const [result, setResult] = useState('');

  const runRustFunctions = async () => {
    // Simple function
    const hello = await hello_world();
    console.log(hello); // "Hello from Rust! 🦀"

    // Function with parameters
    const sum = await add_numbers(5, 3);
    console.log(sum); // "Result: 8"

    // Function with string parameter
    const greeting = await greet("Alice");
    console.log(greeting); // "Hello, Alice! Welcome to Rust."

    setResult(`${hello}\n${sum}\n${greeting}`);
  };

  return (
    <View>
      <Button title="Run Rust Functions" onPress={runRustFunctions} />
      <Text>{result}</Text>
    </View>
  );
}
```

## 🔄 Workflow: Adding New Functions

1. **Update `app.json`**: Add your new function definition
2. **Run prebuild**: `npx expo prebuild --clean`
3. **Implement in Rust**: Edit `my-rust-lib/src/lib.rs`
4. **Build**: `cd my-rust-lib && npm run build:all`
5. **Use**: Import and call your function in React Native

## 📝 Supported Types

| app.json Type | Rust Type       | Swift Type | Kotlin Type | TypeScript Type |
| ------------- | --------------- | ---------- | ----------- | --------------- |
| `string`      | `*const c_char` | `String`   | `String`    | `string`        |
| `number`      | `f64`           | `Double`   | `Double`    | `number`        |
| `boolean`     | `bool`          | `Bool`     | `Boolean`   | `boolean`       |

## 🏗️ Architecture

expo-rustify uses a **template-based generation** approach:

1. **Config Plugin** reads your function definitions from `app.json`
2. **Generator** creates a complete project structure with:
   - Rust source templates
   - Native module wrappers (Swift/Kotlin)
   - TypeScript type definitions
   - Build scripts
3. **Build Scripts** compile Rust for each platform and copy binaries
4. **Prebuild** integrates everything into your Expo project

## 🔧 Advanced Configuration

### Custom Rust Dependencies

Edit `my-rust-lib/Cargo.toml`:

```toml
[dependencies]
jni = "0.21.1"
serde = "1.0"
serde_json = "1.0"
# Add your dependencies here
```

### Complex Return Types

For complex data, return JSON strings from Rust:

```rust
use serde_json::json;

#[unsafe(no_mangle)]
pub unsafe extern "C" fn get_user_data() -> *const std::os::raw::c_char {
    let data = json!({
        "name": "Alice",
        "age": 30,
        "active": true
    });
    CString::new(data.to_string()).unwrap().into_raw()
}
```

Then parse in JavaScript:

```typescript
const userData = JSON.parse(await get_user_data());
console.log(userData.name); // "Alice"
```

## 🐛 Troubleshooting

### iOS Build Issues

```bash
# Install cbindgen
cargo install cbindgen

# Check Rust targets
rustup target add aarch64-apple-ios aarch64-apple-ios-sim

# Clean build
cd my-rust-lib
rm -rf target
npm run build:ios
```

### Android Build Issues

```bash
# Install cargo-ndk
cargo install cargo-ndk

# Set NDK path
export ANDROID_NDK_HOME=/path/to/ndk

# Check targets
rustup target add aarch64-linux-android armv7-linux-androideabi

# Clean build
cd my-rust-lib
rm -rf target
npm run build:android
```

## 📄 License

MIT

## 🤝 Contributing

Contributions welcome! Please open an issue or PR.

## 🙏 Credits

Built with inspiration from:

- [expo-widget](https://github.com/expo/expo) - Config plugin patterns
- [Tantivy](https://github.com/quickwit-oss/tantivy) - Rust FFI examples
