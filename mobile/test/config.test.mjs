import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_API_BASE,
  resolveApiUrlFromHostUri,
  resolveDefaultApiBase,
} from '../src/config.ts';

test('resolveApiUrlFromHostUri extracts LAN IP from Expo hostUri and maps to port 5000', () => {
  assert.equal(
    resolveApiUrlFromHostUri('10.53.0.106:8081'),
    'http://10.53.0.106:5000'
  );
  assert.equal(
    resolveApiUrlFromHostUri('exp://192.168.1.42:8081'),
    'http://192.168.1.42:5000'
  );
  assert.equal(
    resolveApiUrlFromHostUri('http://172.20.10.3:8081/index.bundle?platform=ios'),
    'http://172.20.10.3:5000'
  );
});

test('resolveApiUrlFromHostUri returns null for empty, invalid, or Expo tunnel hostUri', () => {
  assert.equal(resolveApiUrlFromHostUri(null), null);
  assert.equal(resolveApiUrlFromHostUri(''), null);
  assert.equal(resolveApiUrlFromHostUri('u-abc123.anonymous.1money.exp.direct:80'), null);
  assert.equal(resolveApiUrlFromHostUri('abc.ngrok-free.app'), null);
});

test('resolveDefaultApiBase prefers detected Metro LAN host and falls back to DEFAULT_API_BASE', () => {
  assert.equal(
    resolveDefaultApiBase('10.53.0.106:8081'),
    'http://10.53.0.106:5000'
  );
  assert.equal(resolveDefaultApiBase(undefined), DEFAULT_API_BASE);
  assert.equal(resolveDefaultApiBase('tunnel.exp.direct'), DEFAULT_API_BASE);
});
