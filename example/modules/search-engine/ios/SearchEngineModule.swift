import ExpoModulesCore

public class SearchEngineModule: Module {
  public func definition() -> ModuleDefinition {
    Name("SearchEngine")

    
    AsyncFunction("initialize_index") { () -> String in
      
      let resultPtr = initialize_index()
      let result = String(cString: resultPtr!)
      free_string(UnsafeMutablePointer(mutating: resultPtr))
      return result
    }

    AsyncFunction("add_document") { (title: String, body: String) -> String in
      let c_title = ((title as NSString).utf8String)!
      let c_body = ((body as NSString).utf8String)!
      let resultPtr = add_document(c_title, c_body)
      let result = String(cString: resultPtr!)
      free_string(UnsafeMutablePointer(mutating: resultPtr))
      return result
    }

    AsyncFunction("search_documents") { (query: String) -> String in
      let c_query = ((query as NSString).utf8String)!
      let resultPtr = search_documents(c_query)
      let result = String(cString: resultPtr!)
      free_string(UnsafeMutablePointer(mutating: resultPtr))
      return result
    }

    AsyncFunction("get_document_count") { () -> String in
      
      let resultPtr = get_document_count()
      let result = String(cString: resultPtr!)
      free_string(UnsafeMutablePointer(mutating: resultPtr))
      return result
    }
  }
}
