/**
 * The style a box or a button ends up with on the phone, for tests.
 *
 * The CSS in a `styled` template is not evaluated by the usual test stand-ins,
 * and the faults these tests watch only show once it is. So this loads the
 * real styled-components native build (css-to-react-native) with a tiny
 * react-native underneath, and resolves the props it hands to the view the way
 * React Native does (ReactNativeAttributePayload.diffProperties):
 *
 *  - the props are applied in order, `style` in its place among them;
 *  - a later `undefined` clears what an earlier style set;
 *  - a specific side or corner beats the general one, wherever it came from
 *    (the caller reads `borderTopLeftRadius ?? borderRadius`).
 *
 * A View keeps `style` where it stood among its props. A Pressable takes it out
 * and puts it last, as React Native's Pressable does.
 *
 * Not a test on its own.
 */
import Module from 'node:module';
import React from 'react';

const h = React.createElement;
const anyModule = Module as any;
// The app's JSX is compiled with the classic runtime under tsx.
(globalThis as any).React = React;

const flatten = (style: any): Record<string, any> =>
  Array.isArray(style) ? Object.assign({}, ...style.map(flatten)) : (style || {});

const ReactNative = {
  StyleSheet: { create: (s: unknown) => s, flatten },
  View: (p: any) => h('nativeview', p),
  Pressable: ({ style, ...rest }: any) => h('nativeview', { ...rest, style }),
};

/** Props that are also style keys on the native side. */
const LAYOUT_KEYS = /^(align|justify|flex|padding|margin|border|width$|height$|backgroundColor$|overflow$|position$)/;

export function resolveNative(props: Record<string, unknown>): Record<string, any> {
  const out: Record<string, any> = {};
  for (const [key, value] of Object.entries(props)) {
    if (key === 'style') Object.assign(out, flatten(value));
    else if (!LAYOUT_KEYS.test(key)) continue;
    else if (value !== undefined) out[key] = value;
    else if (key in out) out[key] = undefined;
  }
  return out;
}

/** The four corners as native draws them. */
export const corners = (s: Record<string, any>) =>
  ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'].map(c => s[`border${c}Radius`] ?? s.borderRadius ?? 0);

const extra: Record<string, unknown> = {
  'react-native': ReactNative,
  '@/services': { __esModule: true, ParentLayoutContext: React.createContext(undefined) },
  '@expo/vector-icons': { __esModule: true, MaterialCommunityIcons: () => null },
  '../texts/SH3': { __esModule: true, default: () => null },
};

/** Loads a component of the app (path relative to this folder) over the real styled-components native build. */
export function loadNative(path: string): React.ComponentType<any> {
  const load = anyModule._load;
  const real = require.resolve('styled-components/native').replace(
    /native[\\/].*$/,
    'native/dist/styled-components.native.cjs.js',
  );
  // Nothing of the app's own modules may be left over from an earlier stand-in.
  for (const key of Object.keys(require.cache)) {
    if (/[\\/]src[\\/]components[\\/](layouts|buttons)[\\/]/.test(key)) delete require.cache[key];
  }
  anyModule._load = function (request: string, ...rest: unknown[]) {
    if (request === 'styled-components/native') return load.call(this, real, ...rest);
    if (request in extra) return extra[request];
    return load.call(this, request, ...rest);
  };
  try {
    return require(path).default;
  } finally {
    anyModule._load = load;
  }
}

/** Renders `Component` and returns the resolved style of the outermost native view. */
export function nativeStyle(Component: React.ComponentType<any>, props: Record<string, unknown>) {
  // react-test-renderer is loaded here so that a caller's redirects are in place.
  const TestRenderer = require('react-test-renderer');
  const theme = { layouts: { defaultRadius: 8 }, colors: {}, fontSizes: {} };
  const { ThemeProvider } = require(
    require.resolve('styled-components/native').replace(/native[\\/].*$/, 'native/dist/styled-components.native.cjs.js'),
  );
  let r: any;
  TestRenderer.act(() => {
    r = TestRenderer.create(h(ThemeProvider, { theme }, h(Component, props)));
  });
  return resolveNative(r.root.findAll((n: any) => n.type === 'nativeview')[0].props);
}
