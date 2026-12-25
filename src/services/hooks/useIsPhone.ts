import { Platform } from 'react-native';
import useDeviceClass from './useDeviceClass';

/**
 * Whether this is a native phone. On the web `screen` is whatever the browser
 * reports (a test viewport is its own screen), so width alone decides there.
 */
export default function useIsPhone(): boolean {
  const { isPhone } = useDeviceClass();
  return Platform.OS !== 'web' && isPhone;
}
