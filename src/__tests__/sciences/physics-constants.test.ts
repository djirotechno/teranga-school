import { describe, it, expect } from 'vitest';
import { convertUnit } from '@/lib/sciences/physics-constants';

describe('convertUnit', () => {
  it('converts temperature between Celsius, Kelvin and Fahrenheit', () => {
    expect(convertUnit('temperature', 0, 'C', 'K')).toBeCloseTo(273.15, 2);
    expect(convertUnit('temperature', 300, 'K', 'C')).toBeCloseTo(26.85, 2);
    expect(convertUnit('temperature', 100, 'C', 'F')).toBeCloseTo(212, 2);
  });

  it('converts energy, pressure and angles accurately', () => {
    expect(convertUnit('energie', 1, 'eV', 'J')).toBeCloseTo(1.602176634e-19, 24);
    expect(convertUnit('pression', 1, 'bar', 'Pa')).toBeCloseTo(100000, 2);
    expect(convertUnit('angle', 180, 'deg', 'rad')).toBeCloseTo(Math.PI, 6);
  });
});
