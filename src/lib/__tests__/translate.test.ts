import { expect, it } from 'vitest';
import { translate } from '../translate';

it('translates fixed, numbered and salary labels, and leaves source text alone', () => {
  expect(translate('10th Pass', 'hi')).toBe('10वीं पास');
  expect(translate('85% match', 'kn')).toBe('85% ಹೊಂದಾಣಿಕೆ');
  expect(translate('₹12,000 per month', 'hi')).toBe('₹12,000 प्रति माह');
  expect(translate('Acme Traders', 'kn')).toBe('Acme Traders');
  expect(translate('10th Pass', 'en')).toBe('10th Pass');
});
