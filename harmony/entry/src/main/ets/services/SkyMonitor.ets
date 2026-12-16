import type { ISky } from '../core/Satellites';
import { geoLocationManager } from '@kit.LocationKit';
import { satelliteReport } from '../core/Satellites';

export class SkyMonitor {
  private listener?: (status: geoLocationManager.SatelliteStatusInfo) => void;
  private report?: ISky;
  private state = '';

  get status(): string { return this.state; }

  current(now: number): ISky | undefined {
    return this.report && now - this.report.time < 10000 ? this.report : undefined;
  }

  watch(active: boolean): void {
    if (!active) {
      const listener = this.listener;
      this.listener = undefined;
      this.report = undefined;
      this.state = '';
      if (listener) {
        try { geoLocationManager.off('satelliteStatusChange', listener); } catch { /* Service stopped. */ }
      }
      return;
    }
    if (this.listener || this.state) return;
    try {
      if (!geoLocationManager.isGnssServiceSupported()) {
        this.state = '设备不支持卫星定位';
        return;
      }
      const listener = (status: geoLocationManager.SatelliteStatusInfo): void => {
        if (this.listener === listener) this.report = satelliteReport(status, Date.now());
      };
      this.listener = listener;
      this.state = '等待卫星数据';
      geoLocationManager.on('satelliteStatusChange', listener);
    } catch {
      this.listener = undefined;
      this.state = '卫星数据暂不可用';
    }
  }
}
