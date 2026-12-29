import { describe, it, expect } from 'vitest';
import { PORTAL_NAV, ROLE_META } from '../src/lib/utils/navigation.js';

describe('MEDVERIFY Portal Navigation & Role Configuration', () => {
  it('defines distinct navigation trees for all six roles', () => {
    const roles = ['MANUFACTURER', 'DISTRIBUTOR', 'PHARMACY', 'HOSPITAL', 'GOVERNMENT', 'CONSUMER'];
    for (const r of roles) {
      expect(PORTAL_NAV[r]).toBeDefined();
      expect(PORTAL_NAV[r].length).toBeGreaterThanOrEqual(10);
      expect(ROLE_META[r]).toBeDefined();
    }
  });
});
