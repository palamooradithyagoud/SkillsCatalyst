import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { getSafeHttpUrl, getSafeExternalHref } from '@/lib/utils';

describe('P0-06 Frontend URL XSS Sanitizers', () => {
  it('allows valid http and https URLs via getSafeHttpUrl', () => {
    assert.equal(getSafeHttpUrl('https://skillscatalyst.in/apply?id=1'), 'https://skillscatalyst.in/apply?id=1');
    assert.equal(getSafeHttpUrl('http://localhost:3000/test'), 'http://localhost:3000/test');
    assert.equal(getSafeHttpUrl('  https://example.com/path  '), 'https://example.com/path');
  });

  it('rejects javascript:, data:, vbscript:, relative, and control-char URLs via getSafeHttpUrl', () => {
    for (const bad of [
      null,
      undefined,
      '',
      '   ',
      'javascript:alert(1)',
      'JAVASCRIPT:alert(1)',
      'java\x00script:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'vbscript:msgbox(1)',
      '//evil.example.com/phish',
      '/relative/path',
      'not a url',
    ]) {
      assert.equal(getSafeHttpUrl(bad), null, `Expected null for ${String(bad)}`);
    }
  });

  it('normalizes schemeless profile hosts while blocking dangerous schemes via getSafeExternalHref', () => {
    assert.equal(getSafeExternalHref('github.com/adithya'), 'https://github.com/adithya');
    assert.equal(getSafeExternalHref('https://linkedin.com/in/adithya'), 'https://linkedin.com/in/adithya');

    for (const bad of [
      null,
      undefined,
      '',
      'javascript:alert(document.cookie)',
      'java\nscript:alert(1)',
      'data:text/html;base64,PHNjcmlwdD4=',
      'vbscript:execute',
      'file:///etc/passwd',
      '//evil.example.com',
    ]) {
      assert.equal(getSafeExternalHref(bad), '#', `Expected '#' fallback for ${String(bad)}`);
    }
  });
});
