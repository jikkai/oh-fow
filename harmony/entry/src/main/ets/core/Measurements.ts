import type { Locale } from './Localizer';
import { numberText } from './Numbers';

export type UnitSystem = 'metric' | 'imperial';

export function readUnits(value: string): UnitSystem {
  return value === 'imperial' ? 'imperial' : 'metric';
}

const FOOT = 0.3048;
const MILE = 5280 * FOOT;

// All inputs remain in metres, square metres or metres per second. Round only
// after conversion, so changing units never changes a track or a level target.
export class Measurements {
  readonly system: UnitSystem;
  private readonly locale: Locale;
  private readonly lengthUnit: number;
  private readonly distanceUnit: number;

  constructor(locale: Locale, system: UnitSystem) {
    this.locale = locale;
    this.system = system;
    this.lengthUnit = system === 'imperial' ? FOOT : 1;
    this.distanceUnit = system === 'imperial' ? MILE : 1000;
  }

  area(squareMetres: number): string {
    // A millionth of a square mile exceeds one square metre.
    const total = squareMetres / (this.distanceUnit * this.distanceUnit);
    return this.system === 'imperial' ? numberText(total, this.locale, 7) + ' mi²' :
      numberText(total, this.locale, 6) + ' km²';
  }

  private smallAreaValue(squareMetres: number): number {
    return squareMetres / (this.lengthUnit * this.lengthUnit);
  }

  smallAreaNumber(squareMetres: number, digits: number): string {
    return numberText(this.smallAreaValue(squareMetres), this.locale, digits);
  }

  smallArea(squareMetres: number, digits: number = 0): string {
    return this.smallAreaNumber(squareMetres, digits) +
      (this.system === 'imperial' ? ' ft²' : ' m²');
  }

  change(squareMetres: number): string {
    return squareMetres < this.distanceUnit * this.distanceUnit ? this.smallArea(squareMetres) : this.area(squareMetres);
  }

  remaining(squareMetres: number): string {
    if (squareMetres >= this.distanceUnit * this.distanceUnit) return this.area(squareMetres);
    return numberText(Math.ceil(this.smallAreaValue(squareMetres)), this.locale) +
      (this.system === 'imperial' ? ' ft²' : ' m²');
  }

  difference(squareMetres: number): string {
    const area = Math.abs(squareMetres);
    const value = this.smallAreaValue(area);
    if (value < 0.005) return this.smallArea(0);
    return (squareMetres > 0 ? '+' : '−') + (value < 1 ? this.smallArea(area, 2) : this.change(area));
  }

  distance(metres: number): string {
    if (metres < this.distanceUnit) {
      return numberText(Math.round(metres / this.lengthUnit), this.locale) +
        (this.system === 'imperial' ? '\u00a0ft' : '\u00a0m');
    }
    return numberText(metres / this.distanceUnit, this.locale, 2) +
      (this.system === 'imperial' ? '\u00a0mi' : '\u00a0km');
  }

  altitude(metres: number): string {
    return numberText(Math.round(metres / this.lengthUnit), this.locale) + (this.system === 'imperial' ? ' ft' : ' m');
  }

  accuracy(metres: number): string {
    return numberText(Math.ceil(metres / this.lengthUnit), this.locale) + (this.system === 'imperial' ? ' ft' : ' m');
  }

  speed(metresPerSecond: number): string {
    const value = metresPerSecond * 3600 / this.distanceUnit;
    return numberText(value, this.locale, 1) + (this.system === 'imperial' ? ' mph' : ' km/h');
  }
}
