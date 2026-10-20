import { easyPassword } from './easy-password';

describe('easyPassword', () => {
  it('cumple el mínimo de 8 y se lee fácil', () => {
    for (let i = 0; i < 200; i++) {
      const p = easyPassword();
      expect(p.length).toBeGreaterThanOrEqual(8);
      expect(p).toMatch(/^[A-Za-z]+\d{3}$/);
    }
  });
});
