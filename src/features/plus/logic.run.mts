import assert from 'node:assert/strict';
import { buyLabel, terms, trialName, type PlanOffer } from './logic.ts';

const year: PlanOffer = { id: 'a', kind: 'annual', price: '$29.99', perMonth: '$2.50', trial: { value: 1, unit: 'WEEK' } };
const month: PlanOffer = { id: 'm', kind: 'monthly', price: '$4.99', perMonth: null, trial: null };
assert.equal(trialName(year.trial), '7-day');
assert.equal(trialName({ value: 1, unit: 'MONTH' }), '1-month');
assert.equal(trialName({ value: 3, unit: 'UNKNOWN' }), null);
assert.equal(trialName({ value: 0, unit: 'DAY' }), null);
assert.equal(buyLabel(year), 'Start 7-day free trial');
assert.equal(buyLabel(month), 'Subscribe for $4.99 a month');
assert.match(terms(year, 'Google Play'), /^Free for the 7-day trial, then \$29\.99 every year\. Renews automatically/);
assert.match(terms(month, 'Google Play'), /^\$4\.99 every month\. .*Cancel any time in Google Play\.$/);
console.log('ok plus wording');
