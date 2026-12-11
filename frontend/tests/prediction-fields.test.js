import assert from 'node:assert/strict';
import test from 'node:test';
import { exampleOrder, extraFields, hasModelInputs, orderFields, prepareOrder } from '../src/prediction-fields.js';

const modelInfo = {
  input_ranges: Object.fromEntries(
    [...orderFields, ...extraFields].filter(field => field.numeric).map(field => [field.id, [0, 1]]),
  ),
  subcategories: { Electronics: ['Laptops'], Beauty: ['Haircare'] },
};
Object.assign(modelInfo.input_ranges, {
  price: [19.51, 64879],
  product_page_views: [1, 28],
  quantity: [1, 5],
});

test('model metadata must include every numeric range before enabling predictions', () => {
  assert.equal(hasModelInputs(modelInfo), true);
  assert.equal(hasModelInputs(null), false);
  const incompleteRanges = { ...modelInfo.input_ranges };
  delete incompleteRanges.price;
  assert.equal(hasModelInputs({ ...modelInfo, input_ranges: incompleteRanges }), false);
});

test('rejects an above-range value and a fractional quantity before submission', () => {
  const { errors } = prepareOrder({ ...exampleOrder, product_page_views: '1200', quantity: '2.5' }, modelInfo);
  assert.equal(errors.product_page_views, 'Enter a value from 1 to 28.');
  assert.equal(errors.quantity, 'Enter a whole number.');
});

test('accepts both bounds and converts numeric values, while omitting blank optional fields', () => {
  for (const boundary of ['1', '28']) {
    const { errors, payload } = prepareOrder({
      ...exampleOrder, product_page_views: boundary, quantity: '', fragile_item: true,
    }, modelInfo);
    assert.deepEqual(errors, {});
    assert.equal(payload.product_page_views, Number(boundary));
    assert.equal(payload.price, 1581.93);
    assert.equal(payload.fragile_item, true);
    assert.equal('quantity' in payload, false);
  }
});

test('rejects below-range fields, incompatible subcategories, and missing order details', () => {
  const { errors } = prepareOrder({
    ...exampleOrder, price: '10', brand: '', product_page_views: '0', sub_category: 'Haircare',
  }, modelInfo);
  assert.deepEqual(Object.keys(errors).sort(), ['brand', 'price', 'product_page_views', 'sub_category']);
});
