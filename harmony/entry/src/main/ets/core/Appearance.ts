export type Appearance = '跟随系统' | '浅色' | '深色';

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
