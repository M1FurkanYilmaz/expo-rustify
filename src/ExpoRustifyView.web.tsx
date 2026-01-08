import * as React from 'react';

import { ExpoRustifyViewProps } from './ExpoRustify.types';

export default function ExpoRustifyView(props: ExpoRustifyViewProps) {
  return (
    <div>
      <iframe
        style={{ flex: 1 }}
        src={props.url}
        onLoad={() => props.onLoad({ nativeEvent: { url: props.url } })}
      />
    </div>
  );
}
