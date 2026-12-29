/** Asks what to do with unsaved changes when a screen closes by any route (back button, gesture, header). */
import { useEffect, useRef } from 'react';
import { Alert } from 'react-native';

/** Returns `release()`: call it when the user saved or deleted on purpose, so nothing is asked. */
export function useLeaveGuard(isDirty: () => boolean, save: () => void, discard?: () => void): () => void {
  const latest = useRef({ isDirty, save, discard });
  const released = useRef(false);
  useEffect(() => {
    latest.current = { isDirty, save, discard };
  });
  useEffect(() => {
    released.current = false;
    return () => {
      const l = latest.current;
      if (released.current || !l.isDirty()) return;
      Alert.alert('Save your changes?', 'You left without saving.', [
        { text: 'Discard', style: 'destructive', onPress: () => l.discard?.() },
        { text: 'Save', onPress: () => l.save() },
      ], { cancelable: false });
    };
  }, []);
  return () => {
    released.current = true;
  };
}
