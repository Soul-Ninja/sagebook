import { expect, test } from 'vitest';
import { MAX_SOUND } from '../../functions/api/sage/listen';
import { MAX_SECONDS, toWav } from './media';

test('toWav writes a 16 kHz mono header and clamps loud samples', async () => {
  const v = new DataView(await toWav(new Float32Array([0, 1, -2])).arrayBuffer());
  expect(v.byteLength).toBe(50);
  expect([v.getUint16(22, true), v.getUint32(24, true), v.getUint16(34, true), v.getUint32(40, true)]).toEqual([1, 16000, 16, 6]);
  expect([v.getInt16(44, true), v.getInt16(46, true), v.getInt16(48, true)]).toEqual([0, 32767, -32767]);
});

test('the longest video the app takes still fits the server', () => {
  expect(toWav(new Float32Array(MAX_SECONDS * 16_000)).size).toBe(MAX_SOUND);
});
