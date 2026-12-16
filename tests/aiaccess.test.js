import { describe, expect, it } from 'vitest';
import { S } from '../src/core/state.js';
import { aiOn, viaServer } from '../src/core/aiaccess.js';

describe('shared AI access', () => {
  it('is off without a key of your own and without a signed-in account', async () => {
    S.cfg.geminiKey = ''; expect(aiOn()).toBe(false);
    await expect(viaServer({ system: 's', messages: [{ role: 'user', content: 'hi' }] })).rejects.toThrow(/Gemini API key/);
  });
  it('is on with your own key', () => { S.cfg.geminiKey = 'AIzaFake'; expect(aiOn()).toBe(true); S.cfg.geminiKey = ''; });
});
