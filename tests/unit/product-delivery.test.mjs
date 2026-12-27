import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deliveryText, isDelivered, nothingDelivered } from '../../src/modules/products/product-delivery.model.ts';

const d = (countedUnits, waitingUnits, notDeliveredUnits) => ({ countedUnits, waitingUnits, notDeliveredUnits });
test('only what there is some of is said, and nothing without a courier', () => {
  assert.equal(deliveryText(d(10, 1200, 2)), '1,200 on their way · 2 not delivered');
  assert.equal(deliveryText(d(10, 0, 1)), '1 not delivered');
  assert.equal(deliveryText(d(10, 0, 0)), null);
  assert.equal(deliveryText(undefined), null);
});
test('nothing delivered yet is not a missing figure, and an absent delivery is not either', () => {
  assert.equal(nothingDelivered(d(0, 4, 0)), true);
  assert.equal(nothingDelivered(d(1, 4, 0)), false);
  assert.equal(nothingDelivered(undefined), false);
  assert.equal(isDelivered('DELIVERED'), true);
  assert.equal(isDelivered(undefined), false);
});
