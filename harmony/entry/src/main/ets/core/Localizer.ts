import { messages } from './Messages';
import { numberText } from './Numbers';

export type Locale = 'zh-CN' | 'zh-TW' | 'en' | 'de';
export type Language = 'system' | Locale;

export function readLanguage(value: string): Language {
  return value === 'zh-CN' || value === 'zh-TW' || value === 'en' || value === 'de' ? value : 'system';
}

function systemLocale(language: string): Locale {
  const parts = language.toLowerCase().split(/[-_]/);
  if (parts[0] === 'en') return 'en';
  if (parts[0] === 'de') return 'de';
  if (parts[0] === 'zh' && !parts.includes('hans') &&
    (parts.includes('hant') || parts.includes('tw') || parts.includes('hk') || parts.includes('mo'))) return 'zh-TW';
  return 'zh-CN';
}

// Replace the whole instance when the preference or system language changes.
// Views can then redraw without resetting the map, navigation or recording.
export class Localizer {
  readonly language: Language;
  readonly locale: Locale;

  constructor(language: Language = 'system', system: string = '') {
    this.language = language;
    this.locale = language === 'system' ? systemLocale(system) : language;
  }

  t(source: string, ...args: (string | number)[]): string {
    const message = messages.get(source);
    let text = source;
    if (message && this.locale === 'zh-TW') text = message.tw;
    if (message && this.locale === 'en') text = args[0] === 1 && message.one ? message.one : message.en;
    if (message && this.locale === 'de') text = args[0] === 1 && message.deOne ? message.deOne : message.de;
    // Substitute once. User-supplied names may themselves contain braces or dollar signs.
    if (!args.length) return text;
    return text.replace(/\{(\d+)\}/g, (_match: string, index: string) => {
      const value = args[Number(index)];
      return typeof value === 'number' ? numberText(value, this.locale) : value;
    });
  }

  // Worker, native and persisted backup errors cross boundaries as strings.
  // Only expose known application messages, never raw system or server errors.
  error(message: string, fallback: string): string {
    if (messages.has(message)) return this.t(message);
    const http = /^WebDAV 请求失败（HTTP (\d+)）。$/.exec(message);
    if (http) return this.t('WebDAV 请求失败（HTTP {0}）。', http[1]);
    const limit = /^文件为空或超过 (\d+) MiB。$/.exec(message);
    if (limit) return this.t('文件为空或超过 {0} MiB。', Number(limit[1]));
    return this.t(fallback);
  }
}
