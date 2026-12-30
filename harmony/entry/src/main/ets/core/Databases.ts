export const PRIMARY = 'Primary';

export interface IDatabase {
  id: string;
  name: string;
  area: number;
}

export function databaseName(name: string, entries: IDatabase[], current?: string): string {
  const value = name.trim();
  if (!value || value.length > 32) throw new Error('请输入 1 至 32 个字符的数据库名称。');
  if (/[\\/:*?"<>|\x00-\x1f\x7f]/.test(value) || value.endsWith('.')) throw new Error('名称包含无效的目录字符。');
  if (value.toLowerCase() === PRIMARY.toLowerCase() && current !== PRIMARY) throw new Error('Primary 是主数据库的备份目录。');
  if (entries.some(entry => entry.id !== current && entry.name.toLowerCase() === value.toLowerCase())) {
    throw new Error('已有同名数据库，请更换名称。');
  }
  return value;
}

// Display names never enter SQL identifiers. The primary
// namespace continues to own the existing tables and unprefixed metadata.
export class DatabaseScope {
  readonly id: string;
  readonly fog: string;
  readonly checkpoints: string;
  readonly prior: string;

  constructor(id: string) {
    if (id !== PRIMARY && !/^[a-f0-9]{32}$/.test(id)) throw new Error('数据库标识无效。');
    this.id = id;
    const suffix = id === PRIMARY ? '' : '_' + id;
    this.fog = 'fog' + suffix;
    this.checkpoints = 'checkpoints' + suffix;
    this.prior = 'prior_blocks' + suffix;
  }

  key(name: string): string {
    if (this.id === PRIMARY || ['activeDatabase', 'connected', 'davTarget', 'davLease', 'camera', 'satellite', 'traffic', 'roadNames', 'transit',
      'nativeMapLines', 'mapPreferences', 'style', 'language', 'units', 'appearance', 'dockMetric', 'levelRing', 'trackMode', 'wifiStop',
      'keepScreenOn', 'reminders', 'recordHaptics', 'milestoneHaptics', 'satelliteOnly', 'routeGain', 'preferExploration'].includes(name)) return name;
    return this.id + '/' + name;
  }
}
