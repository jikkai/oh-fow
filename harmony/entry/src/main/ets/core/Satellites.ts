import type { Localizer } from './Localizer';

// Satellite arrays share indices. Missing optional fields do not mean zero satellites used.
export interface ISatelliteInput {
  satellitesNumber: number;
  satelliteIds: number[];
  satelliteConstellation?: number[];
  satelliteAdditionalInfo?: number[];
  carrierToNoiseDensitys: number[];
  altitudes: number[];
  azimuths: number[];
}

export interface ISatellite {
  id: number;
  constellation: string;
  used?: boolean;
  cn0?: number;
  elevation: number;
  azimuth: number;
}

export interface ISky {
  time: number;
  total: number;
  used?: number;
  mean?: number;
  strongestMean?: number;
  satellites: ISatellite[];
}

export interface IConstellation {
  name: string;
  satellites: ISatellite[];
  used?: number;
}

export function constellations(sky: ISky): IConstellation[] {
  const groups = new Map<string, ISatellite[]>();
  for (const sat of sky.satellites) {
    const group = groups.get(sat.constellation);
    if (group) group.push(sat);
    else groups.set(sat.constellation, [sat]);
  }
  const result: IConstellation[] = [];
  groups.forEach((satellites, name) => {
    const used = satellites.every(sat => sat.used !== undefined) ? satellites.filter(sat => sat.used).length : undefined;
    result.push({ name, satellites: satellites.sort((a, b) => a.id - b.id), used });
  });
  return result.sort((a, b) => SYSTEMS.indexOf(a.name) - SYSTEMS.indexOf(b.name));
}

const SYSTEMS = ['其他', 'GPS', 'SBAS', 'GLONASS', 'QZSS', '北斗', 'Galileo', 'NavIC'];

export function satelliteReport(data: ISatelliteInput, time: number): ISky {
  const satellites: ISatellite[] = [];
  const count = data.satellitesNumber;
  const flags = data.satelliteAdditionalInfo;
  let known = count === 0 || (flags !== undefined && flags.length >= count);
  let used = 0;
  let sum = 0;
  const readings: number[] = [];
  for (let i = 0; i < Math.min(count, data.satelliteIds.length); i++) {
    const flag = flags?.[i];
    const inFix = flag !== undefined && Number.isInteger(flag) && flag >= 0 ? (flag & 4) !== 0 : undefined;
    if (inFix === undefined) known = false;
    const strength = data.carrierToNoiseDensitys[i];
    const cn0 = Number.isFinite(strength) && strength > 0 ? strength : undefined;
    if (inFix) {
      used++;
      if (cn0 !== undefined) {
        sum += cn0;
        readings.push(cn0);
      }
    }
    const system = data.satelliteConstellation?.[i] ?? 0;
    satellites.push({ id: data.satelliteIds[i], constellation: SYSTEMS[system] || SYSTEMS[0],
      used: inFix, cn0, elevation: data.altitudes[i], azimuth: data.azimuths[i] });
  }
  known = known && satellites.length === count;
  if (!known || !readings.length) return { time, total: count, used: known ? used : undefined, satellites };
  // Keep the all-satellite mean for diagnostics. Weak additional signals
  // should not dilute the strongest four used by the dock indicator.
  const strongest = readings.sort((a, b) => b - a).slice(0, 4);
  const strongestMean = strongest.reduce((total, cn0) => total + cn0, 0) / strongest.length;
  return { time, total: count, used, mean: sum / readings.length, strongestMean, satellites };
}

export function satelliteCount(sky: ISky, l10n: Localizer): string {
  return sky.used === undefined ? l10n.t('{0} 颗', sky.total) : sky.used + ' / ' + sky.total;
}

export function signalStrength(sky: ISky): string {
  return sky.mean === undefined ? '' : Math.round(sky.mean) + ' dB-Hz';
}

export function visibleInSky(satellite: ISatellite): boolean {
  return satellite.elevation >= 0 && satellite.elevation <= 90 && satellite.azimuth >= 0 && satellite.azimuth <= 360;
}

export function skyProfile(satellite: ISatellite, width: number, height: number): ISkyPosition | undefined {
  if (!visibleInSky(satellite)) return undefined;
  return { x: satellite.azimuth / 360 * width, y: (90 - satellite.elevation) / 90 * height };
}

export interface ISkyPosition {
  x: number;
  y: number;
}
