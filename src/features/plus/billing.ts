/**
 * Subscriptions through RevenueCat (Google Play and the App Store).
 * Set EXPO_PUBLIC_REVENUECAT_ANDROID_KEY / _IOS_KEY to turn it on; without a key Plus stays free for everyone.
 * Only an anonymous id and the purchase itself reach RevenueCat. Never pass it a name or any spending.
 */
import { AppState, Linking, Platform } from 'react-native';
import type { CustomerInfo, PurchasesPackage } from 'react-native-purchases';

import type { PlanOffer } from './logic';
import { setPlus } from './state';

/** Must match the entitlement identifier in the RevenueCat dashboard. */
const ENTITLEMENT = 'plus';
export const STORE_NAME = Platform.OS === 'ios' ? 'the App Store' : 'Google Play';

const KEY = (Platform.OS === 'ios' ? process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY : process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY)?.trim();
// RevenueCat closes a release build that has a Test Store key, so only real store keys count there.
const on = Platform.OS !== 'web' && !!KEY && (__DEV__ || /^(goog|appl)_/.test(KEY));

type SDK = typeof import('react-native-purchases');
let sdk: SDK | null = null;
let packages: PurchasesPackage[] = [];
/** a purchase was interrupted or is waiting; ask the store again when the app is next opened */
let recheck = false;

function apply(info: CustomerInfo) {
  const e = info.entitlements.active[ENTITLEMENT];
  setPlus({
    status: e ? 'plus' : 'free',
    until: e?.expirationDate ?? null,
    renews: e?.willRenew ?? false,
    trial: e?.periodType === 'TRIAL',
    billingIssue: !!e?.billingIssueDetectedAt,
    manageUrl: info.managementURL,
  });
}

/** Call once when the app starts. Returns a cleanup function. */
export function startBilling(): () => void {
  if (!on || !KEY) return () => {};
  try {
    if (!sdk) {
      // Loaded only when billing is on, so builds without the native module still run.
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      sdk = require('react-native-purchases') as SDK;
      sdk.default.configure({ apiKey: KEY });
      setPlus({ status: 'checking' });
    }
  } catch {
    sdk = null;
    return () => {};
  }
  const P = sdk.default;
  P.addCustomerInfoUpdateListener(apply);
  const refresh = async () => {
    try {
      if (recheck) {
        recheck = false;
        await P.syncPurchases();
      }
      apply(await P.getCustomerInfo());
    } catch {
      // Offline: keep the last answer.
    }
  };
  void refresh();
  const sub = AppState.addEventListener('change', (s) => {
    if (s === 'active') void refresh();
  });
  return () => {
    sub.remove();
    P.removeCustomerInfoUpdateListener(apply);
  };
}

export async function loadOffers() {
  if (!sdk) return;
  setPlus({ offersFailed: false });
  try {
    const current = (await sdk.default.getOfferings()).current;
    packages = [current?.annual, current?.monthly].filter((p): p is PurchasesPackage => !!p);
    const offers = packages.map((p): PlanOffer => {
      const free = p.product.defaultOption?.freePhase?.billingPeriod;
      const annual = p === current?.annual;
      return {
        id: p.identifier,
        kind: annual ? 'annual' : 'monthly',
        price: p.product.priceString,
        perMonth: annual ? p.product.pricePerMonthString : null,
        // Android only: the App Store shows its own trial terms, and eligibility there needs a separate check.
        trial: free ? { value: free.value, unit: free.unit } : null,
      };
    });
    setPlus({ offers, offersFailed: !offers.length });
  } catch {
    setPlus({ offersFailed: true });
  }
}

export type BuyResult = { ok: true } | { ok: false; message: string | null };

export async function buy(id: string): Promise<BuyResult> {
  const pkg = packages.find((p) => p.identifier === id);
  if (!sdk || !pkg) return { ok: false, message: 'Plans are not available right now. Please try again.' };
  const code = sdk.PURCHASES_ERROR_CODE;
  try {
    const { customerInfo } = await sdk.default.purchasePackage(pkg);
    apply(customerInfo);
    if (customerInfo.entitlements.active[ENTITLEMENT]) return { ok: true };
    recheck = true;
    return { ok: false, message: 'Your payment went through, but Plus is not on yet. Tap Restore purchases in a minute.' };
  } catch (e) {
    const err = e as { code?: string; userCancelled?: boolean | null };
    recheck = true;
    if (err.userCancelled || err.code === code.PURCHASE_CANCELLED_ERROR) return { ok: false, message: null };
    if (err.code === code.PAYMENT_PENDING_ERROR) return { ok: false, message: `Your payment is waiting for approval in ${STORE_NAME}. Plus turns on once it goes through.` };
    if (err.code === code.PRODUCT_ALREADY_PURCHASED_ERROR) return { ok: false, message: 'You already have this subscription. Tap Restore purchases to turn it on.' };
    if (err.code === code.NETWORK_ERROR || err.code === code.OFFLINE_CONNECTION_ERROR) return { ok: false, message: 'You seem to be offline. Check your connection and try again.' };
    return { ok: false, message: `${STORE_NAME} could not complete the purchase. Please try again.` };
  }
}

/** Only from a button: the store may ask the person to sign in. */
export async function restore(): Promise<'restored' | 'none' | 'failed'> {
  if (!sdk) return 'failed';
  try {
    const info = await sdk.default.restorePurchases();
    apply(info);
    return info.entitlements.active[ENTITLEMENT] ? 'restored' : 'none';
  } catch {
    return 'failed';
  }
}

export async function manage(url: string | null) {
  if (url) await Linking.openURL(url);
  else await sdk?.default.showManageSubscriptions();
}
