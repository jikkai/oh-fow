import type { UnitSystem } from './Measurements';
import { Measurements } from './Measurements';
import { messages } from './Messages';
import { numberText } from './Numbers';

export type Locale = 'zh-CN' | 'zh-TW' | 'en' | 'de' | 'ja' | 'ko';
export type Language = 'system' | Locale;

export function readLanguage(value: string): Language {
  switch (value) {
    case 'zh-CN':
    case 'zh-TW':
    case 'en':
    case 'de':
    case 'ja':
    case 'ko': return value;
    default: return 'system';
  }
}

function systemLocale(language: string): Locale {
  const parts = language.toLowerCase().split(/[-_]/);
  if (parts[0] === 'en') return 'en';
  if (parts[0] === 'de') return 'de';
  if (parts[0] === 'ja') return 'ja';
  if (parts[0] === 'ko') return 'ko';
  if (parts[0] === 'zh' && !parts.includes('hans') &&
    (parts.includes('hant') || parts.includes('tw') || parts.includes('hk') || parts.includes('mo'))) return 'zh-TW';
  return 'zh-CN';
}

// Replace the whole instance when the preference or system language changes.
// Views can then redraw without resetting the map, navigation or recording.
export class Localizer {
  readonly language: Language;
  readonly locale: Locale;
  readonly units: Measurements;

  constructor(language: Language = 'system', system: string = '', units: UnitSystem = 'metric') {
    this.language = language;
    this.locale = language === 'system' ? systemLocale(system) : language;
    this.units = new Measurements(this.locale, units);
  }

  t(source: string, ...args: (string | number)[]): string {
    const message = messages.get(source);
    let text = source;
    if (message && this.locale === 'zh-TW') text = message.tw;
    if (message && this.locale === 'en') text = args[0] === 1 && message.one ? message.one : message.en;
    if (message && this.locale === 'de') text = args[0] === 1 && message.deOne ? message.deOne : message.de;
    if (message && this.locale === 'ja') text = message.ja;
    if (message && this.locale === 'ko') text = message.ko;
    // Substitute once. User-supplied names may themselves contain braces or dollar signs.
    if (!args.length) return text;
    return text.replace(/\{(\d+)\}/g, (_match: string, index: string) => {
      const value = args[Number(index)];
      return typeof value === 'number' ? numberText(value, this.locale) : value;
    });
  }

  // Saved sessions keep the original rejection reason, independent of display settings.
  rejection(reason: string): string {
    if (reason === '定位误差超过 35 m') return this.t('定位误差超过 {0}', this.units.distance(35));
    if (reason === '网络或室内定位误差超过 20 m') return this.t('网络或室内定位误差超过 {0}', this.units.distance(20));
    return this.t(reason);
  }

  gained(squareMetres: number): string {
    const unit = this.units.system === 'imperial' ? '{0} 平方英尺' : '{0} 平方米';
    return this.t(unit, this.units.smallAreaNumber(squareMetres, 1));
  }

  // Worker, native and persisted backup errors cross boundaries as strings.
  // Only expose known application messages, never raw system or server errors.
  error(message: string, fallback: string): string {
    if (message === '跨城公交的起终点直线距离不能超过 100 公里。') {
      return this.t('跨城公交的起终点直线距离不能超过 {0}。', this.units.distance(100000));
    }
    if (messages.has(message)) return this.t(message);
    const http = /^WebDAV 请求失败（HTTP (\d+)）。$/.exec(message);
    if (http) return this.t('WebDAV 请求失败（HTTP {0}）。', http[1]);
    const limit = /^文件为空或超过 (\d+) MiB。$/.exec(message);
    if (limit) return this.t('文件为空或超过 {0} MiB。', Number(limit[1]));
    return this.t(fallback);
  }
}
