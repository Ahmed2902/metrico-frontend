import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const m = { exports: {} };
new Function('require', 'module', 'exports', ts.transpileModule(readFileSync('src/modules/couriers/shipment-link.model.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(() => { throw new Error('no imports'); }, m, m.exports);
const { waitingText, reasonErrors, linkFailureText, shipmentName } = m.exports;

test('every reason a shipment waits has its own words, and an unknown one still says something', () => {
  const codes = ['LINK', 'NO_REFERENCE', 'NO_ORDER', 'AMBIGUOUS_ORDER', 'AMBIGUOUS_SHIPMENT', 'MANUAL_HISTORY', 'CONFLICT', 'PARCEL_OLDER_THAN_ORDER', 'REJECTED', 'ALREADY_LINKED', 'RACE', 'NOT_FOUND'];
  assert.equal(new Set(codes.map(waitingText)).size, codes.length);
  assert.equal(waitingText('SOMETHING_NEW'), 'It is waiting to be matched.');
  assert.match(waitingText('AMBIGUOUS_ORDER'), /will not guess/);
});

test('a reason is 3 to 500 characters after trimming', () => {
  assert.equal(reasonErrors('').length, 1);
  assert.equal(reasonErrors('  ab  ').length, 1);
  assert.deepEqual(reasonErrors('abc'), []);
  assert.deepEqual(reasonErrors('x'.repeat(500)), []);
  assert.equal(reasonErrors('x'.repeat(501)).length, 1);
});

test('refusals read in words: permission, hourly limit, conflicts and missing things', () => {
  assert.match(linkFailureText({ status: 403 }), /owners and admins/);
  assert.match(linkFailureText({ status: 429 }), /this hour/);
  assert.match(linkFailureText({ code: 'ALREADY_LINKED' }), /already linked/);
  assert.match(linkFailureText({ code: 'NOT_LINKED' }), /not linked/);
  assert.equal(linkFailureText({ code: 'LINK_CONFLICT', message: 'The shipment changed while you were linking it. Reload and try again.' }), 'The shipment changed while you were linking it. Reload and try again.');
  assert.match(linkFailureText({ code: 'ORDER_NOT_FOUND' }), /order was not found/);
  assert.equal(linkFailureText({ status: 400, message: 'Say why, in a few words' }), 'Say why, in a few words');
  assert.equal(linkFailureText(null), 'That did not work. Try again.');
});

test('a shipment is named by its tracking number, then its reference, then the courier id', () => {
  assert.equal(shipmentName({ id: 'abcdefghi', trackingNumber: 'T1', merchantReference: 'R', providerShipmentId: 'P' }), 'T1');
  assert.equal(shipmentName({ id: 'abcdefghi', trackingNumber: null, merchantReference: 'R', providerShipmentId: 'P' }), 'R');
  assert.equal(shipmentName({ id: 'abcdefghi', trackingNumber: null, merchantReference: null, providerShipmentId: 'P' }), 'P');
  assert.equal(shipmentName({ id: 'abcdefghi', trackingNumber: null, merchantReference: null }), 'abcdefgh');
});

test('who linked it: the name, Automatic for the robot, and an honest fallback when a person has no name', () => {
  const { actorText, waitingCount } = m.exports;
  assert.equal(actorText({ actorUserId: 'u', actorName: 'Mona Hassan' }), 'Mona Hassan');
  assert.equal(actorText({ actorUserId: 'u', actorName: null }), 'A team member');
  assert.equal(actorText({ actorUserId: 'u' }), 'A team member');
  assert.equal(actorText({ actorUserId: null, actorName: null }), 'Automatic');
  assert.doesNotMatch(actorText({ actorUserId: '12345678-aaaa' }), /1234/);
});

test('the waiting count is said only when the server sends it', () => {
  const { waitingCount } = m.exports;
  assert.equal(waitingCount(undefined, 3), null);
  assert.equal(waitingCount(0, 0), null);
  assert.equal(waitingCount(1, 1), '1 shipment is waiting.');
  assert.equal(waitingCount(120, 25), '120 shipments are waiting. Showing 25.');
  assert.equal(waitingCount(25, 25), '25 shipments are waiting.');
});

test('a suggestion says why in one sentence, and leaves out a reason it does not know', () => {
  const { suggestionReasons } = m.exports;
  assert.equal(suggestionReasons(['SAME_CASH', 'SAME_REGION', 'CLOSE_DATE']), 'Same cash amount, same governorate and sent soon after the order.');
  assert.equal(suggestionReasons(['SAME_CASH', 'NEW_ONE']), 'Same cash amount.');
  assert.equal(suggestionReasons([]), '');
});

test('likely matches are confirmed together only when no two shipments share the order', () => {
  const { likelyMatches } = m.exports;
  const s = (orderId, strength = 'LIKELY') => ({ orderId, orderName: orderId, strength });
  assert.deepEqual(likelyMatches([{ id: 'a', suggestions: [s('1')] }, { id: 'b', suggestions: [s('2', 'POSSIBLE')] }, { id: 'c' }, { id: 'd', suggestions: [s('3')] }, { id: 'e', suggestions: [s('3')] }]), [{ shipmentId: 'a', orderId: '1' }]);
});
