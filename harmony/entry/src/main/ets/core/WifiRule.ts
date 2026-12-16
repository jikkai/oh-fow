export interface IWifiRule {
  enabled: boolean;
  networks: string[];
}

export function usableSsid(value: string): boolean {
  return value.trim().length > 0 && value.toLowerCase() !== '<unknown ssid>' && !/[\x00\r\n]/.test(value);
}

export function wifiRule(value: string): IWifiRule {
  if (value) {
    try {
      const data = JSON.parse(value) as IWifiRule;
      if (Array.isArray(data.networks)) {
        const names: string[] = [];
        for (const name of data.networks) {
          if (typeof name === 'string' && usableSsid(name) && !names.includes(name)) names.push(name);
        }
        return { enabled: data.enabled === true && names.length > 0, networks: names };
      }
    } catch { /* A damaged preference must not prevent opening the database. */ }
  }
  return { enabled: false, networks: [] };
}
