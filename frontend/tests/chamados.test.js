const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const chamadosScript = fs.readFileSync(
  path.join(__dirname, '../js/chamados.js'),
  'utf8'
);

test('busca chamados também pela descrição do incidente', async () => {
  const linhas = [];
  const tbody = {
    replaceChildren(...novasLinhas) {
      linhas.splice(0, linhas.length, ...novasLinhas);
    },
  };
  const context = {
    URLSearchParams,
    document: {
      documentElement: { lang: 'pt-BR' },
      querySelector: () => tbody,
      createElement: (tag) => {
        const elemento = {
          tagName: tag,
          children: [],
          appendChild(filho) {
            this.children.push(filho);
          },
          append(...filhos) {
            this.children.push(...filhos);
          },
          setAttribute() {},
          addEventListener() {},
        };
        Object.defineProperty(elemento, 'textContent', {
          set(valor) { this.text = String(valor); },
          get() { return this.text; },
        });
        return elemento;
      },
    },
    window: { location: { search: '?q=internet%20inst%C3%A1vel' } },
    api: {
      get: async () => [{
        id: 42,
        titulo: 'Falha de acesso',
        descricao: 'Incidente: internet instável no escritório',
        status: 'Aberto',
        prioridade: 'Alta',
        criado_em: '2026-10-22T00:00:00.000Z',
      }],
    },
    exigirLogin: () => true,
    console,
  };

  vm.runInNewContext(chamadosScript, context);
  await new Promise((resolve) => setImmediate(resolve));

  assert.equal(linhas.length, 1);
  assert.deepEqual(
    linhas[0].children.slice(0, 5).map((celula) => celula.textContent),
    ['42', 'Falha de acesso', 'Aberto', 'Alta', '22/10/2026']
  );
});
