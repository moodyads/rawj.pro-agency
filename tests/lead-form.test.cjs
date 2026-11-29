const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

const source = readFileSync(join(__dirname, '../site.js'), 'utf8');

async function attempt(response) {
  let submit;
  let reset = false;
  let sent = null;
  const success = { style: {} };
  const failure = { hidden: true };
  const button = { disabled: false };
  const form = {
    querySelector(selector) {
      return {
        '[data-name]': { value: 'Example Merchant' },
        '[data-phone]': { value: '+201000000000' },
        '[data-country]': { value: 'Egypt' },
        'button[type="submit"]': button,
        '.form-success': success,
        '.lead-submit-error': failure,
      }[selector];
    },
    querySelectorAll: () => [],
    addEventListener: (_event, fn) => { submit = fn; },
    reportValidity: () => true,
    reset: () => { reset = true; },
  };
  vm.runInNewContext(source, {
    document: {
      getElementById: () => null,
      querySelector: () => null,
      querySelectorAll: selector => selector === '.lead-form' ? [form] : [],
      addEventListener: (_event, init) => init(),
    },
    FormData: class { constructor() { return [['name', 'Example Merchant']]; } },
    AbortSignal,
    fetch: async (url, options) => {
      sent = { url, method: options.method, body: JSON.parse(options.body) };
      return response;
    },
  });
  await submit({ preventDefault() {} });
  return { reset, success: success.style.display, failed: !failure.hidden, sending: button.disabled, sent };
}

test('consultation acknowledges only an accepted response from the configured provider', async () => {
  const ok = await attempt({ ok: true, json: async () => ({ success: 'true' }) });
  assert.equal(ok.success, 'block');
  assert.equal(ok.reset, true);
  assert.equal(ok.failed, false);
  assert.equal(ok.sending, false);
  assert.deepEqual(ok.sent, { url: 'https://formsubmit.co/ajax/info@rawj.pro', method: 'POST', body: { name: 'Example Merchant' } });
});

test('a success HTTP status without provider acceptance preserves lead details', async () => {
  const failure = await attempt({ ok: true, json: async () => ({ success: false }) });
  assert.equal(failure.success, 'none');
  assert.equal(failure.reset, false);
  assert.equal(failure.failed, true);
  assert.equal(failure.sending, false);
});
