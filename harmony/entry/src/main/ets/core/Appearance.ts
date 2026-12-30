export type Appearance = '跟随系统' | '浅色' | '深色';

export type MapSwitch = 'fadeFog' | 'unexplored' | 'recent' | 'scale' | 'buildings' | 'water' | 'parks' |
  'boundaries' | 'satelliteRoads' | 'speedZoom';
export type AccuracyRing = 'always' | 'poor' | 'never';
export type MapTextSize = 'small' | 'standard' | 'large';

export interface IMapPreferences {
  enabled: MapSwitch[];
  accuracy: AccuracyRing;
  textSize: MapTextSize;
  transparency: number;
}

const DEFAULT_SWITCHES: MapSwitch[] = ['fadeFog', 'unexplored', 'recent', 'scale', 'water', 'boundaries', 'satelliteRoads'];
const MAP_SWITCHES: MapSwitch[] = [...DEFAULT_SWITCHES, 'buildings', 'parks', 'speedZoom'];

export function mapPreferences(saved?: IMapPreferences): IMapPreferences {
  return {
    enabled: saved && Array.isArray(saved.enabled) ?
      saved.enabled.filter(key => MAP_SWITCHES.includes(key)) : DEFAULT_SWITCHES.slice(),
    accuracy: saved?.accuracy === 'always' || saved?.accuracy === 'never' ? saved.accuracy : 'poor',
    textSize: saved?.textSize === 'small' || saved?.textSize === 'large' ? saved.textSize : 'standard',
    transparency: saved && Number.isInteger(saved.transparency) && saved.transparency >= 0 && saved.transparency <= 4 ?
      saved.transparency : 2
  };
}

export const POOR_ACCURACY = 20;

export type MapLine = 'road.highway' | 'road.national' | 'road.province' | 'transit';

export interface IMapLineStyle {
  feature: MapLine;
  label: string;
  color: string;
  edge?: string;
}

export function mapLineStyles(dark: boolean): IMapLineStyle[] {
  return [
    { feature: 'road.highway', label: '高速公路与快速路', color: '#F0B45E', edge: '#BE813B' },
    { feature: 'road.national', label: '国道', color: dark ? '#DAC293' : '#E4C78D' },
    { feature: 'road.province', label: '省道', color: dark ? '#AABBD0' : '#9EACC4' },
    { feature: 'transit', label: '地铁与铁路', color: dark ? '#72CADA' : '#344866' }
  ];
}

export function readAppearance(value: string): Appearance {
  return value === '浅色' || value === '深色' ? value : '跟随系统';
}

export function usesDarkColors(mode: Appearance, dark: boolean): boolean {
  return mode === '跟随系统' ? dark : mode === '深色';
}

export function lightStatusIcons(onMap: boolean, whiteFog: boolean, dark: boolean): boolean {
  // The map's status bar sits on a scrim tinted to match the user's fog.
  return onMap ? !whiteFog : dark;
}
