import { requireNativeModule } from 'expo-modules-core';

// Ensure this string matches the Name() in Swift/Kotlin exactly
const NativeModule = requireNativeModule('SearchEngine');


export async function initialize_index(): Promise<string> {
  return await NativeModule.initialize_index();
}


export async function add_document(title: string, body: string): Promise<string> {
  return await NativeModule.add_document(title, body);
}


export async function search_documents(query: string): Promise<string> {
  return await NativeModule.search_documents(query);
}


export async function get_document_count(): Promise<string> {
  return await NativeModule.get_document_count();
}

