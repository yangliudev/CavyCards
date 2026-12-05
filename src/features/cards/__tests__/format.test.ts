import { formatPercent, rarityPips } from '../format';

describe('formatPercent', () => {
  it('shows at most one decimal and drops a trailing zero', () => {
    expect(formatPercent(0.164)).toBe('16.4%');
    expect(formatPercent(0.65)).toBe('65%');
    expect(formatPercent(0.0125)).toBe('1.3%');
  });

  it('never rounds to 0% or 100% unless it is exact', () => {
    expect(formatPercent(0)).toBe('–');
    expect(formatPercent(0.0001)).toBe('<0.1%');
    expect(formatPercent(0.99999)).toBe('>99.9%');
    expect(formatPercent(1)).toBe('100%');
  });
});

describe('rarityPips', () => {
  it('fills one pip per rarity level out of five', () => {
    expect(rarityPips(1)).toBe('●○○○○');
    expect(rarityPips(5)).toBe('●●●●●');
  });
});
