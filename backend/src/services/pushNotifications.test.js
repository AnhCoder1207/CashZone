import assert from 'node:assert/strict';
import test from 'node:test';

import { isExpoPushToken } from './pushNotifications.js';

test('isExpoPushToken accepts both supported Expo token prefixes', () => {
  assert.equal(isExpoPushToken('ExponentPushToken[abcdefghijklmnop]'), true);
  assert.equal(isExpoPushToken('ExpoPushToken[abcDEF123_-xyz]'), true);
});

test('isExpoPushToken rejects malformed or injectable values', () => {
  assert.equal(isExpoPushToken(''), false);
  assert.equal(isExpoPushToken('ExponentPushToken[short]'), false);
  assert.equal(isExpoPushToken('ExponentPushToken[x]\nDROP TABLE users'), false);
  assert.equal(isExpoPushToken('fcm-device-token'), false);
});
