import { NativeModule, requireNativeModule } from 'expo';

import { ExpoRustifyModuleEvents } from './ExpoRustify.types';

declare class ExpoRustifyModule extends NativeModule<ExpoRustifyModuleEvents> {
  PI: number;
  hello(): string;
  setValueAsync(value: string): Promise<void>;
}

// This call loads the native module object from the JSI.
export default requireNativeModule<ExpoRustifyModule>('ExpoRustify');
