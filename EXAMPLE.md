# Complete Example: Building a Text Search Library with expo-rustify

This example shows how to build a real-world Rust-powered text search library using expo-rustify.

## Step 1: Configure in app.json

```json
{
  "expo": {
    "name": "MyApp",
    "plugins": [
      [
        "expo-rustify",
        {
          "libraryName": "search-engine",
          "functions": [
            {
              "name": "initialize_index",
              "params": [],
              "returnType": "string"
            },
            {
              "name": "add_document",
              "params": [
                { "name": "title", "type": "string" },
                { "name": "body", "type": "string" }
              ],
              "returnType": "string"
            },
            {
              "name": "search_documents",
              "params": [{ "name": "query", "type": "string" }],
              "returnType": "string"
            },
            {
              "name": "get_document_count",
              "params": [],
              "returnType": "string"
            }
          ]
        }
      ]
    ]
  }
}
```

## Step 2: Run Prebuild

```bash
npx expo prebuild
```

This creates the `search-engine/` directory in your project.

## Step 3: Add Rust Dependencies

Edit `search-engine/Cargo.toml`:

```toml
[package]
name = "search_engine"
version = "0.1.0"
edition = "2021"

[lib]
crate-type = ["staticlib", "cdylib"]

[dependencies]
jni = "0.21.1"
serde = "1.0"
serde_json = "1.0"
```

## Step 4: Implement Search Logic

Edit `search-engine/src/lib.rs`:

```rust
use std::ffi::{CStr, CString};
use std::sync::{Mutex, OnceLock};
use std::collections::HashMap;
use serde_json;

// Simple in-memory search index
struct SearchIndex {
    documents: Vec<Document>,
}

#[derive(Clone)]
struct Document {
    title: String,
    body: String,
}

static GLOBAL_INDEX: OnceLock<Mutex<SearchIndex>> = OnceLock::new();

fn get_index_mutex() -> &'static Mutex<SearchIndex> {
    GLOBAL_INDEX.get_or_init(|| {
        Mutex::new(SearchIndex {
            documents: Vec::new(),
        })
    })
}

#[unsafe(no_mangle)]
pub unsafe extern "C" fn initialize_index() -> *const std::os::raw::c_char {
    let index_mutex = get_index_mutex();
    if let Ok(mut guard) = index_mutex.lock() {
        guard.documents.clear();
        return CString::new("Index initialized successfully")
            .unwrap()
            .into_raw();
    }
    CString::new("Error: Failed to initialize index")
        .unwrap()
        .into_raw()
}

#[unsafe(no_mangle)]
pub unsafe extern "C" fn add_document(
    title_ptr: *const std::os::raw::c_char,
    body_ptr: *const std::os::raw::c_char,
) -> *const std::os::raw::c_char {
    let title_cstr = unsafe { CStr::from_ptr(title_ptr) };
    let title = match title_cstr.to_str() {
        Ok(s) => s.to_string(),
        Err(_) => return CString::new("Error: Invalid UTF-8 in title")
            .unwrap()
            .into_raw(),
    };

    let body_cstr = unsafe { CStr::from_ptr(body_ptr) };
    let body = match body_cstr.to_str() {
        Ok(s) => s.to_string(),
        Err(_) => return CString::new("Error: Invalid UTF-8 in body")
            .unwrap()
            .into_raw(),
    };

    let index_mutex = get_index_mutex();
    let mut guard = match index_mutex.lock() {
        Ok(g) => g,
        Err(_) => return CString::new("Error: Failed to lock index")
            .unwrap()
            .into_raw(),
    };

    guard.documents.push(Document { title, body });

    CString::new("Document added successfully")
        .unwrap()
        .into_raw()
}

#[unsafe(no_mangle)]
pub unsafe extern "C" fn search_documents(
    query_ptr: *const std::os::raw::c_char,
) -> *const std::os::raw::c_char {
    let query_cstr = unsafe { CStr::from_ptr(query_ptr) };
    let query = match query_cstr.to_str() {
        Ok(s) => s.to_lowercase(),
        Err(_) => return CString::new("[]").unwrap().into_raw(),
    };

    let index_mutex = get_index_mutex();
    let guard = match index_mutex.lock() {
        Ok(g) => g,
        Err(_) => return CString::new("[]").unwrap().into_raw(),
    };

    let mut results = Vec::new();

    for (idx, doc) in guard.documents.iter().enumerate() {
        let title_lower = doc.title.to_lowercase();
        let body_lower = doc.body.to_lowercase();

        if title_lower.contains(&query) || body_lower.contains(&query) {
            results.push(serde_json::json!({
                "id": idx,
                "title": doc.title,
                "body": doc.body,
                "score": 1.0
            }));
        }
    }

    let json_result = serde_json::to_string(&results)
        .unwrap_or_else(|_| "[]".to_string());

    CString::new(json_result).unwrap().into_raw()
}

#[unsafe(no_mangle)]
pub unsafe extern "C" fn get_document_count() -> *const std::os::raw::c_char {
    let index_mutex = get_index_mutex();
    let guard = match index_mutex.lock() {
        Ok(g) => g,
        Err(_) => return CString::new("0").unwrap().into_raw(),
    };

    let count = guard.documents.len();
    CString::new(format!("{}", count)).unwrap().into_raw()
}

#[unsafe(no_mangle)]
pub unsafe extern "C" fn free_string(ptr: *mut std::os::raw::c_char) {
    if !ptr.is_null() {
        unsafe {
            let _ = CString::from_raw(ptr);
        }
    }
}

// Android JNI bindings
#[cfg(target_os = "android")]
pub mod android {
    use crate::*;
    use jni::JNIEnv;
    use jni::objects::{JClass, JString};
    use jni::sys::jstring;
    use std::ffi::{CStr, CString};

    unsafe fn rust_ptr_to_jstring(
        env: &mut JNIEnv,
        ptr: *const std::os::raw::c_char,
    ) -> jstring {
        if ptr.is_null() {
            return env.new_string("").unwrap().into_raw();
        }
        let c_str = CStr::from_ptr(ptr);
        let output = env.new_string(c_str.to_str().unwrap_or("")).unwrap();
        free_string(ptr as *mut std::os::raw::c_char);
        output.into_raw()
    }

    #[unsafe(no_mangle)]
    pub unsafe extern "C" fn Java_expo_modules_rustify_SearchEngineModule_initialize_1index(
        mut env: JNIEnv,
        _class: JClass,
    ) -> jstring {
        let result_ptr = initialize_index();
        rust_ptr_to_jstring(&mut env, result_ptr)
    }

    #[unsafe(no_mangle)]
    pub unsafe extern "C" fn Java_expo_modules_rustify_SearchEngineModule_add_1document(
        mut env: JNIEnv,
        _class: JClass,
        title: JString,
        body: JString,
    ) -> jstring {
        let r_title: String = env.get_string(&title).unwrap().into();
        let r_body: String = env.get_string(&body).unwrap().into();
        let c_title = CString::new(r_title).unwrap();
        let c_body = CString::new(r_body).unwrap();
        let result_ptr = add_document(c_title.as_ptr(), c_body.as_ptr());
        rust_ptr_to_jstring(&mut env, result_ptr)
    }

    #[unsafe(no_mangle)]
    pub unsafe extern "C" fn Java_expo_modules_rustify_SearchEngineModule_search_1documents(
        mut env: JNIEnv,
        _class: JClass,
        query: JString,
    ) -> jstring {
        let r_query: String = env.get_string(&query).unwrap().into();
        let c_query = CString::new(r_query).unwrap();
        let result_ptr = search_documents(c_query.as_ptr());
        rust_ptr_to_jstring(&mut env, result_ptr)
    }

    #[unsafe(no_mangle)]
    pub unsafe extern "C" fn Java_expo_modules_rustify_SearchEngineModule_get_1document_1count(
        mut env: JNIEnv,
        _class: JClass,
    ) -> jstring {
        let result_ptr = get_document_count();
        rust_ptr_to_jstring(&mut env, result_ptr)
    }
}
```

## Step 5: Build the Library

```bash
cd search-engine

# Install dependencies (first time only)
rustup target add aarch64-apple-ios aarch64-apple-ios-sim
rustup target add aarch64-linux-android armv7-linux-androideabi
cargo install cbindgen cargo-ndk

# Build for both platforms
npm run build:all
```

## Step 6: Use in React Native

Create `App.tsx`:

```typescript
import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, Button, FlatList, StyleSheet } from 'react-native';
import {
  initialize_index,
  add_document,
  search_documents,
  get_document_count,
} from './search-engine';

interface SearchResult {
  id: number;
  title: string;
  body: string;
  score: number;
}

export default function App() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [count, setCount] = useState('0');
  const [status, setStatus] = useState('');

  useEffect(() => {
    initializeSearch();
  }, []);

  const initializeSearch = async () => {
    try {
      const result = await initialize_index();
      setStatus(result);

      // Add sample documents
      await add_document('React Native Guide', 'Learn how to build mobile apps with React Native');
      await add_document('Rust Programming', 'Systems programming language focused on safety');
      await add_document('TypeScript Tutorial', 'Typed superset of JavaScript for better development');
      await add_document('Expo Framework', 'Build native apps with React Native and Expo tools');

      const docCount = await get_document_count();
      setCount(docCount);
      setStatus(`Initialized with ${docCount} documents`);
    } catch (error) {
      setStatus(`Error: ${error}`);
    }
  };

  const handleSearch = async () => {
    if (!query.trim()) {
      setResults([]);
      return;
    }

    try {
      const resultsJson = await search_documents(query);
      const parsedResults: SearchResult[] = JSON.parse(resultsJson);
      setResults(parsedResults);
      setStatus(`Found ${parsedResults.length} results`);
    } catch (error) {
      setStatus(`Search error: ${error}`);
      setResults([]);
    }
  };

  const handleAddDocument = async () => {
    try {
      await add_document(`New Document ${Date.now()}`, `Content about ${query}`);
      const docCount = await get_document_count();
      setCount(docCount);
      setStatus(`Added document. Total: ${docCount}`);
    } catch (error) {
      setStatus(`Error adding: ${error}`);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>🦀 Rust Search Engine</Text>
      <Text style={styles.status}>{status}</Text>
      <Text style={styles.count}>Documents: {count}</Text>

      <TextInput
        style={styles.input}
        placeholder="Search documents..."
        value={query}
        onChangeText={setQuery}
        onSubmitEditing={handleSearch}
      />

      <View style={styles.buttonRow}>
        <Button title="Search" onPress={handleSearch} />
        <Button title="Add Document" onPress={handleAddDocument} />
      </View>

      <FlatList
        data={results}
        keyExtractor={(item) => item.id.toString()}
        renderItem={({ item }) => (
          <View style={styles.resultItem}>
            <Text style={styles.resultTitle}>{item.title}</Text>
            <Text style={styles.resultBody}>{item.body}</Text>
            <Text style={styles.resultScore}>Score: {item.score}</Text>
          </View>
        )}
        ListEmptyComponent={
          <Text style={styles.emptyText}>
            {query ? 'No results found' : 'Enter a search query'}
          </Text>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: '#f5f5f5',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginTop: 40,
    marginBottom: 10,
  },
  status: {
    fontSize: 14,
    color: '#666',
    marginBottom: 5,
  },
  count: {
    fontSize: 14,
    color: '#666',
    marginBottom: 20,
  },
  input: {
    backgroundColor: 'white',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ddd',
    marginBottom: 10,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 20,
  },
  resultItem: {
    backgroundColor: 'white',
    padding: 15,
    borderRadius: 8,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#ddd',
  },
  resultTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 5,
  },
  resultBody: {
    fontSize: 14,
    color: '#666',
    marginBottom: 5,
  },
  resultScore: {
    fontSize: 12,
    color: '#999',
  },
  emptyText: {
    textAlign: 'center',
    color: '#999',
    marginTop: 50,
  },
});
```

## Step 7: Run the App

```bash
# iOS
npx expo run:ios

# Android
npx expo run:android
```

## Adding More Functions

Want to add a `clear_index` function?

1. Update `app.json`:

```json
{
  "name": "clear_index",
  "params": [],
  "returnType": "string"
}
```

2. Run prebuild:

```bash
npx expo prebuild --clean
```

3. Implement in `search-engine/src/lib.rs`:

```rust
#[unsafe(no_mangle)]
pub unsafe extern "C" fn clear_index() -> *const std::os::raw::c_char {
    let index_mutex = get_index_mutex();
    if let Ok(mut guard) = index_mutex.lock() {
        guard.documents.clear();
        return CString::new("Index cleared").unwrap().into_raw();
    }
    CString::new("Error clearing index").unwrap().into_raw()
}
```

4. Add Android binding in the `android` module.

5. Rebuild:

```bash
cd search-engine && npm run build:all
```

6. Use it:

```typescript
import { clear_index } from "./search-engine";
await clear_index();
```

That's it! Your Rust-powered search engine is ready to use.
