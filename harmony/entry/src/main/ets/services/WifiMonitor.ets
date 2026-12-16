import type { IWifiRule } from '../core/WifiRule';
import { wifiManager } from '@kit.ConnectivityKit';
import { usableSsid } from '../core/WifiRule';

// Empty means confirmed disconnected. Undefined means unknown, never a reason to resume.
export function currentWifi(): string | undefined {
  try {
    if (!wifiManager.isWifiActive() || !wifiManager.isConnected()) return '';
    const link = wifiManager.getLinkedInfoSync();
    if (link.connState === wifiManager.ConnState.CONNECTED && usableSsid(link.ssid)) return link.ssid;
  } catch { /* Recheck on the next connection event or foreground transition. */ }
  return undefined;
}

export class WifiMonitor {
  private listener?: (state: number) => void;
  private change: (paused: boolean) => void;
  private rule: IWifiRule = { enabled: false, networks: [] };
  private exitTimer = -1;
  private paused = false;
  private checked = 0;

  constructor(change: (paused: boolean) => void) {
    this.change = change;
  }

  watch(rule: IWifiRule): void {
    const paused = this.paused;
    this.stop();
    this.paused = paused;
    this.rule = rule;
    if (!rule.enabled) {
      this.update(false);
      return;
    }
    const listener = (): void => {
      if (this.listener === listener) this.check();
    };
    try {
      wifiManager.on('wifiConnectionChange', listener);
      this.listener = listener;
    } catch { /* The session timer still checks the active connection. */ }
    this.check();
  }

  check(periodic: boolean = false): void {
    if (!this.rule.enabled || (periodic && Date.now() - this.checked < 15000)) return;
    this.checked = Date.now();
    const ssid = currentWifi();
    if (ssid === undefined) return;
    if (this.rule.networks.includes(ssid)) {
      clearTimeout(this.exitTimer);
      this.exitTimer = -1;
      this.update(true);
    } else if (this.paused && this.exitTimer === -1) {
      // Roaming between access points often briefly reports no connection.
      this.exitTimer = setTimeout(() => {
        this.exitTimer = -1;
        const confirmed = currentWifi();
        if (this.rule.enabled && confirmed !== undefined && !this.rule.networks.includes(confirmed)) this.update(false);
      }, 5000);
    }
  }

  private update(paused: boolean): void {
    if (this.paused === paused) return;
    this.paused = paused;
    this.change(paused);
  }

  stop(): void {
    clearTimeout(this.exitTimer);
    this.exitTimer = -1;
    this.paused = false;
    const listener = this.listener;
    this.listener = undefined;
    this.rule = { enabled: false, networks: [] };
    if (listener) {
      try { wifiManager.off('wifiConnectionChange', listener); } catch { /* Wi-Fi unavailable. */ }
    }
  }
}
