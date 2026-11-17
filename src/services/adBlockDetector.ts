/**
 * Detects ad blockers: blocking apps, ad-blocking VPNs and Private DNS (AdGuard DNS, NextDNS…).
 *
 * They all work the same way from the app's side: requests to ad servers fail while the rest of
 * the internet works. So we ask a neutral Google connectivity URL (the "control") and the hosts
 * AdMob serves ads from. Only "control works, ad hosts fail" counts as blocked.
 *
 * Being offline, or a slow network, is never treated as blocking: a child without internet can
 * always play (no ads load then anyway).
 */

export type AdBlockStatus = 'clear' | 'blocked' | 'unknown';

/** Neutral endpoints used by Android itself to test connectivity. Ad blockers don't block them. */
export const CONTROL_URLS = [
  'https://www.gstatic.com/generate_204',
  'https://clients3.google.com/generate_204',
];

/** Hosts AdMob loads ads from. Every common ad-block list and ad-blocking DNS blocks these. */
export const AD_PROBE_URLS = [
  'https://googleads.g.doubleclick.net/pagead/id',
  'https://pagead2.googlesyndication.com/pagead/id',
  'https://securepubads.g.doubleclick.net/pagead/id',
];

const PROBE_TIMEOUT_MS = 5000;

/** Pure decision, kept separate so it can be tested without a network. */
export function classifyAdReachability(controlReachable: boolean, adProbes: boolean[]): AdBlockStatus {
  if (!controlReachable) return 'unknown'; // offline or captive portal: never block
  if (adProbes.length === 0) return 'unknown';
  const failed = adProbes.filter((ok) => !ok).length;
  // A majority must fail, so one flaky ad host can't lock a child out.
  return failed * 2 > adProbes.length ? 'blocked' : 'clear';
}

export type Fetcher = (url: string, init: { method: string; signal: AbortSignal; cache: 'no-store' }) => Promise<unknown>;

/** True if the host answered at all. Any HTTP status counts: only a failed connection doesn't. */
async function reachable(url: string, fetcher: Fetcher, timeoutMs: number): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    await fetcher(url, { method: 'GET', signal: controller.signal, cache: 'no-store' });
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export async function detectAdBlock(
  fetcher: Fetcher = (url, init) => fetch(url, init),
  timeoutMs: number = PROBE_TIMEOUT_MS,
): Promise<AdBlockStatus> {
  const [controls, probes] = await Promise.all([
    Promise.all(CONTROL_URLS.map((u) => reachable(u, fetcher, timeoutMs))),
    Promise.all(AD_PROBE_URLS.map((u) => reachable(u, fetcher, timeoutMs))),
  ]);
  return classifyAdReachability(controls.some(Boolean), probes);
}

/** EXPO_PUBLIC_ADBLOCK_CHECK=off turns the check off, e.g. for internal test builds. */
export const adBlockCheckEnabled = process.env.EXPO_PUBLIC_ADBLOCK_CHECK !== 'off';
