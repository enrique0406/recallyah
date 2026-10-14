Pod::Spec.new do |s|
  s.name           = 'ScreenTime'
  s.version        = '1.0.0'
  s.summary        = 'Family Controls / Device Activity for Recallyah Ligas'
  s.description    = 'Mide el tiempo en apps que distraen para el tiempo salvado.'
  s.author         = 'Recallyah'
  s.homepage       = 'https://github.com/oscarwuwu2007/recallyah'
  s.license        = 'UNLICENSED'
  s.platforms      = { :ios => '16.0' }
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files = '*.{h,m,mm,swift}'
  s.frameworks = 'FamilyControls', 'DeviceActivity', 'ManagedSettings', 'SwiftUI'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
end
