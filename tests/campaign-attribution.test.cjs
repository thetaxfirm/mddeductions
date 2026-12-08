const assert = require('node:assert/strict');
const test = require('node:test');
const { resolve, validate, bookingLink } = require('../campaign-attribution.js');
const value = { utm_source: 'linkedin', utm_medium: 'paid_social', utm_campaign: 'md_deductions_20261208_14d', utm_content: 'md_paid01' };
const query = '?' + new URLSearchParams(value);
function storage() {
  const data = new Map();
  return { getItem: (k) => data.get(k) || null, setItem: (k,v) => data.set(k,v), removeItem: (k) => data.delete(k) };
}
test('approved campaign survives navigation and reaches only the exact booking destination', () => {
  const store = storage(); assert.deepEqual(resolve(query,store,1000),value);
  assert.deepEqual(resolve('',store,1500),value);
  const base = 'https://calendly.com/chriscraig702/medical-device-tax-strategy?month=2026-12';
  const url = new URL(bookingLink(base,resolve('',store,1500)));
  assert.equal(url.searchParams.get('month'),'2026-12');
  assert.equal(url.searchParams.get('utm_content'),'md_paid01');
  assert.equal(bookingLink('https://other.example/calendar',value),'https://other.example/calendar');
  assert.equal(resolve('',store,1801000),null);
});
test('privacy opt-outs, forged values, expired and blocked storage cannot leak stale context', () => {
  for (const [search,disabled] of [['?measurement=off',false],['',true],['?utm_content=private@example.invalid',false]]) {
    const store=storage();resolve(query,store,1000);assert.equal(resolve(search,store,1100,disabled),null);assert.equal(resolve('',store,1200),null);
  }
  assert.equal(validate({...value,utm_content:'<script>'}),null);
  assert.deepEqual(validate({...value,email:'not retained'}),value);
  const blocked={getItem(){throw Error();},setItem(){throw Error();},removeItem(){throw Error();}};
  assert.deepEqual(resolve(query,blocked,1000),value);
  const clean=new URL(bookingLink('https://calendly.com/chriscraig702/medical-device-tax-strategy?utm_source=linkedin',null));
  assert.equal(clean.searchParams.has('utm_source'),false);
});
