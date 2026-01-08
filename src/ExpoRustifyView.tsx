import { requireNativeView } from 'expo';
import * as React from 'react';

import { ExpoRustifyViewProps } from './ExpoRustify.types';

const NativeView: React.ComponentType<ExpoRustifyViewProps> =
  requireNativeView('ExpoRustify');

export default function ExpoRustifyView(props: ExpoRustifyViewProps) {
  return <NativeView {...props} />;
}
