import { describe, it, expect } from 'vitest';
import {
  SVT_SYSTEMS,
  DIGESTION_STAGES,
  getMenstrualCycleState,
} from '@/lib/sciences/svt-systems-data';

describe('svt-systems-data', () => {
  it('defines all 4 human systems with interactive organs and 3 quiz questions each', () => {
    const ids = ['nerveux', 'digestif', 'respiratoire', 'reproducteur'] as const;
    for (const id of ids) {
      const sys = SVT_SYSTEMS[id];
      expect(sys.organs.length).toBeGreaterThanOrEqual(6);
      expect(sys.quiz).toHaveLength(3);
    }
    expect(DIGESTION_STAGES).toHaveLength(4);
  });

  it('models the 28-day menstrual cycle with LH peak at ovulation (J14) and progesterone in luteal phase', () => {
    const j3 = getMenstrualCycleState(3);
    expect(j3.phase).toContain('Menstruation');

    const j14 = getMenstrualCycleState(14);
    expect(j14.phase).toContain('Ovulation');
    expect(j14.lh).toBeGreaterThan(80);

    const j21 = getMenstrualCycleState(21);
    expect(j21.phase).toContain('Phase lutéale');
    expect(j21.progesterone).toBeGreaterThan(70);
  });
});
