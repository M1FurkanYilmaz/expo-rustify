import { registerWebModule, NativeModule } from 'expo';

import { ExpoRustifyModuleEvents } from './ExpoRustify.types';

class ExpoRustifyModule extends NativeModule<ExpoRustifyModuleEvents> {
  PI = Math.PI;
  async setValueAsync(value: string): Promise<void> {
    this.emit('onChange', { value });
  }
  hello() {
    return 'Hello world! 👋';
  }
}

export default registerWebModule(ExpoRustifyModule, 'ExpoRustifyModule');
