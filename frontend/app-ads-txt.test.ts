import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const LINE = 'google.com, pub-8879912967464787, DIRECT, f08c47fec0942fa0';

describe('app-ads.txt', () => {
  it('declara el publisher de AdMob en texto plano IAB', () => {
    const body = readFileSync('public/app-ads.txt', 'utf8').replace(/\r\n/g, '\n');
    expect(body.trim()).toBe(LINE);
    expect(body.endsWith('\n')).toBe(true);
  });
});
