require 'json'

Pod::Spec.new do |s|
  s.name           = 'search-engine'
  s.version        = '1.0.0'
  s.summary        = 'Rust powered search-engine module'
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
  s.vendored_libraries = 'ios/libsearch_engine.a'
  
  # Ensure the header is found
  s.pod_target_xcconfig = {
    'SWIFT_INCLUDE_PATHS' => '$(PODS_TARGET_SRCROOT)/ios',
    'OTHER_LDFLAGS' => '-lsqlite3' 
  }
end
