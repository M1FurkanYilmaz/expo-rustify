package expo.modules.search_engine

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class SearchEngineModule : Module() {
  // JNI functions - must be private external
  private external fun initialize_index(): String
  private external fun add_document(title: String, body: String): String
  private external fun search_documents(query: String): String
  private external fun get_document_count(): String

  companion object {
    init {
      System.loadLibrary("search_engine")
    }
  }

  override fun definition() = ModuleDefinition {
    Name("SearchEngine")

    AsyncFunction("initialize_index") {  ->
      initialize_index()
    }

    AsyncFunction("add_document") { title: String, body: String ->
      add_document(title, body)
    }

    AsyncFunction("search_documents") { query: String ->
      search_documents(query)
    }

    AsyncFunction("get_document_count") {  ->
      get_document_count()
    }
  }
}
