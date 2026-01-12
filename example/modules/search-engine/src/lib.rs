use std::ffi::{CStr, CString};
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


#[no_mangle]
pub extern "C" fn initialize_index() -> *mut std::os::raw::c_char {

    // TODO: User implementation goes here
    let result = format!("Rust: Processed {} args", "0"); 
    std::ffi::CString::new(result).unwrap().into_raw()
}

#[no_mangle]
pub extern "C" fn add_document(title: *const std::os::raw::c_char, body: *const std::os::raw::c_char) -> *mut std::os::raw::c_char {

    let _title_str = unsafe { std::ffi::CStr::from_ptr(title) }.to_str().unwrap();
    let _body_str = unsafe { std::ffi::CStr::from_ptr(body) }.to_str().unwrap();
    // TODO: User implementation goes here
    let result = format!("Rust: Processed {} args", "2"); 
    std::ffi::CString::new(result).unwrap().into_raw()
}

#[no_mangle]
pub extern "C" fn search_documents(query: *const std::os::raw::c_char) -> *mut std::os::raw::c_char {

    let _query_str = unsafe { std::ffi::CStr::from_ptr(query) }.to_str().unwrap();
    // TODO: User implementation goes here
    let result = format!("Rust: Processed {} args", "1"); 
    std::ffi::CString::new(result).unwrap().into_raw()
}

#[no_mangle]
pub extern "C" fn get_document_count() -> *mut std::os::raw::c_char {

    // TODO: User implementation goes here
    let result = format!("Rust: Processed {} args", "0"); 
    std::ffi::CString::new(result).unwrap().into_raw()
}

// --- Android / JNI Implementation ---

#[cfg(target_os = "android")]
#[allow(non_snake_case)]
pub mod android {
    use super::*;
    use jni::JNIEnv;
    use jni::objects::{JClass, JString};
    use jni::sys::jstring;


    #[no_mangle]
    pub extern "C" fn Java_expo_modules_rustify_SearchEngineModule_initialize_1index(
        mut env: JNIEnv,
        _class: JClass,
        
    ) -> jstring {

        // Call the core logic (simplified for template)
        let output = format!("Rust JNI: initialize_index called");
        let output_c = std::ffi::CString::new(output).unwrap();
        env.new_string(output_c.to_str().unwrap()).expect("Couldn't create java string!").into_raw()
    }

    #[no_mangle]
    pub extern "C" fn Java_expo_modules_rustify_SearchEngineModule_add_1document(
        mut env: JNIEnv,
        _class: JClass,
        title: jni::objects::JString, body: jni::objects::JString
    ) -> jstring {

        let title_str: String = env.get_string(&title).expect("Couldn't get java string!").into();
        let body_str: String = env.get_string(&body).expect("Couldn't get java string!").into();
        // Call the core logic (simplified for template)
        let output = format!("Rust JNI: add_document called");
        let output_c = std::ffi::CString::new(output).unwrap();
        env.new_string(output_c.to_str().unwrap()).expect("Couldn't create java string!").into_raw()
    }

    #[no_mangle]
    pub extern "C" fn Java_expo_modules_rustify_SearchEngineModule_search_1documents(
        mut env: JNIEnv,
        _class: JClass,
        query: jni::objects::JString
    ) -> jstring {

        let query_str: String = env.get_string(&query).expect("Couldn't get java string!").into();
        // Call the core logic (simplified for template)
        let output = format!("Rust JNI: search_documents called");
        let output_c = std::ffi::CString::new(output).unwrap();
        env.new_string(output_c.to_str().unwrap()).expect("Couldn't create java string!").into_raw()
    }

    #[no_mangle]
    pub extern "C" fn Java_expo_modules_rustify_SearchEngineModule_get_1document_1count(
        mut env: JNIEnv,
        _class: JClass,
        
    ) -> jstring {

        // Call the core logic (simplified for template)
        let output = format!("Rust JNI: get_document_count called");
        let output_c = std::ffi::CString::new(output).unwrap();
        env.new_string(output_c.to_str().unwrap()).expect("Couldn't create java string!").into_raw()
    }
}
