import { describe, expect, it } from 'vitest';
import { payInUsdPerYear } from './jobPay';

describe('payInUsdPerYear', () => {
  it('accepts dollars a year, and posts that say nothing', () => {
    for (const s of [
      null,
      '',
      '$200-260K + equity',
      '$145,008–$172,452/year',
      '$60-120K USD/year',
      '180-250K',
      '$100-120k; will consider half-time',
      '$180k-$250k base + bonus, OTE up to $300k',
    ]) {
      expect(payInUsdPerYear(s)).toBe(true);
    }
  });

  it('refuses other currencies', () => {
    for (const s of [
      '£80k',
      '€120k-€200k + equity',
      '70k - 100k EUR',
      '₹45-65 LPA',
      '$185K–$215K (SF/NY), CA$170K–$240K (Toronto)',
      'Equity + R$ 30,000 (~US$ 5,280) contest prize',
    ]) {
      expect(payInUsdPerYear(s)).toBe(false);
    }
  });

  it('refuses pay by the hour, day or month', () => {
    for (const s of [
      'Paid, $10.35 – $13.95 / hour',
      'Contract, hourly $27-34/hr, 20-25 h/week',
      '$75–100/hr (Technical Product Lead)',
      '$3,000–4,000/month',
      '$76k-98k / $22-27/h / $38-54/h',
      '$800 day rate',
      '$5,000 a month',
    ]) {
      expect(payInUsdPerYear(s)).toBe(false);
    }
  });
});
