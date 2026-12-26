import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clientKey } from '../src/app.js';

const key = (header, ip = '10.20.1.5') => clientKey({
  ip, headers: header === undefined ? {} : { 'cloudfront-viewer-address': header },
});

test('an IPv4 visitor is limited by address, without the port', () => {
  assert.equal(key('203.0.113.9:46532'), '203.0.113.9');
  assert.equal(key('203.0.113.9:1025'), key('203.0.113.9:65000'));
});

test('an IPv6 visitor is limited by /64 network', () => {
  assert.equal(key('2001:db8:85a3:12:8a2e:370:7334:1:46532'), '2001:db8:85a3:12::/64');
  assert.equal(key('2001:db8:85a3:12::1:443'), key('2001:0DB8:85a3:0012:ffff:ffff:ffff:ffff:8080'));
  assert.equal(key('[2001:db8::1]:443'), '2001:db8:0:0::/64');
  assert.notEqual(key('2001:db8:85a3:12::1:443'), key('2001:db8:85a3:13::1:443'));
});

test('without a usable header the connection address is used', () => {
  assert.equal(key(undefined), '10.20.1.5');
  assert.equal(key(''), '10.20.1.5');
  assert.equal(key('not-an-address:80'), '10.20.1.5');
  assert.equal(key(undefined, '::ffff:127.0.0.1'), '127.0.0.1');
});

test('the old Vercel header is ignored', () => {
  assert.equal(clientKey({ ip: '10.0.0.1', headers: { 'x-vercel-forwarded-for': 'someone' } }), '10.0.0.1');
});
