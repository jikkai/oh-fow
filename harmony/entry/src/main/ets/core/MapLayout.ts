export interface IMapLayout {
  floating: boolean;
  wide: boolean;
  dockWidth: number;
  mapWidth: number;
  dockLeft: number;
  dockBottom: number;
  panelHeight: number;
  layersHeight: number;
  expandedLayersHeight: number;
}

// Use the window in vp, including when it occupies only part of a tablet display.
export function mapLayout(width: number, height: number, left: number, right: number,
  top: number, bottom: number, pixel: number = 1): IMapLayout {
  const usable = Math.max(0, width - left - right);
  const available = height - top - bottom;
  const floating = usable >= 600 && available >= 400;
  const wide = floating && usable >= 840;
  const tools = wide ? Math.min(480, Math.max(384, Math.round(usable * 0.38))) : 480;
  // Reserve the dock and gap on tablets. A phone sheet covers the dock.
  const panelHeight = Math.max(0, available - 160);
  const limit = floating ? panelHeight : Math.max(0, height - top - 8);
  // Fit the original quick controls: heading, fog samples, width, divider and layers.
  const quick = 62 + 109 + 70 + pixel + 144 + (floating ? 16 : bottom + 12);
  const layersHeight = Math.min(quick, limit);
  // Show the whole first group where possible, retaining a strip of visible map.
  const firstGroup = 16 + 24 + 86 + 52 + 16;
  const expandedLayersHeight = Math.min(limit, Math.max(layersHeight,
    Math.min(quick + firstGroup, height * 0.85), height * 0.78));
  return {
    floating, wide,
    dockWidth: floating ? tools : width,
    mapWidth: wide ? width - left - tools : width,
    dockLeft: wide ? left + 16 : floating ? left + (usable - tools) / 2 : 0,
    dockBottom: floating ? bottom + 16 : 0,
    panelHeight, layersHeight, expandedLayersHeight
  };
}

// Both edit tools are centred, so the strip beside them remains usable for strokes.
export function overEditTools(x: number, y: number, width: number, bottom: number, floating: boolean): boolean {
  return Math.abs(x - width / 2) <= 300 && y >= bottom - (floating ? 128 : 112);
}
