const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const apiScript = fs.readFileSync(path.join(__dirname, '../js/api.js'), 'utf8');

test('requisições da API usam a mesma origem do site', async () => {
  let urlRecebida;
  const context = {
    fetch: async (url) => {
      urlRecebida = url;
      return { ok: true, status: 200, json: async () => ({ status: 'ok' }) };
    },
    localStorage: { getItem: () => null },
    sessionStorage: { setItem() {} },
    window: { location: { pathname: '/dashboard.html', replace() {} } },
  };
  vm.runInNewContext(apiScript, context);

  await vm.runInNewContext('api.get("/health")', context);

  assert.equal(urlRecebida, '/api/health');
});
