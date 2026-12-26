export interface IMapLayout {
  floating: boolean;
  wide: boolean;
  dockWidth: number;
  mapWidth: number;
  dockLeft: number;
  dockBottom: number;
  panelHeight: number;
}

// Use the window in vp, including when it occupies only part of a tablet display.
export function mapLayout(width: number, height: number, left: number, right: number,
  top: number, bottom: number): IMapLayout {
  const usable = Math.max(0, width - left - right);
  const available = height - top - bottom;
  const floating = usable >= 600 && available >= 400;
  const wide = floating && usable >= 840;
  const tools = wide ? Math.min(480, Math.max(384, Math.round(usable * 0.38))) : 480;
  return {
    floating, wide,
    dockWidth: floating ? tools : width,
    mapWidth: wide ? width - left - tools : width,
    dockLeft: wide ? left + 16 : floating ? left + (usable - tools) / 2 : 0,
    dockBottom: floating ? bottom + 16 : 0,
    // Leave space for the dock, the gap between cards and the upper window inset.
    panelHeight: Math.max(0, available - 160)
  };
}

// Both edit tools are centred, so the strip beside them remains usable for strokes.
export function overEditTools(x: number, y: number, width: number, bottom: number, floating: boolean): boolean {
  return Math.abs(x - width / 2) <= 300 && y >= bottom - (floating ? 128 : 112);
}
