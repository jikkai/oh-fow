export type Appearance = '跟随系统' | '浅色' | '深色';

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
