/**
 * Home-screen widget. Android only for now; this file is what other platforms get.
 * Keep it .tsx like update.android.tsx: Metro tries every .ts name first, so a .ts file here would win on Android too.
 */
export function registerWidget() {}
export function updateWidget() {}
export const canPinWidget = false;
export async function pinWidget(): Promise<boolean> {
  return false;
}
