const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const dashboardScript = fs.readFileSync(path.join(__dirname, '../js/dashboard.js'), 'utf8');

class ElementFalso {
  constructor(tagName) {
    this.tagName = tagName;
    this.children = [];
    this.attributes = {};
    this.listeners = {};
    this.textContent = '';
  }

  setAttribute(name, value) {
    this.attributes[name] = value;
  }

  append(...children) {
    this.children.push(...children);
  }

  replaceChildren(...children) {
    this.children = children;
  }

  addEventListener(name, callback) {
    this.listeners[name] = callback;
  }
}

function criarContexto(api) {
  const resumo = new ElementFalso('section');
  const context = {
    api,
    console: { error() {} },
    document: {
      getElementById: (id) => (id === 'resumo' ? resumo : null),
      createElement: (tagName) => new ElementFalso(tagName),
    },
    exigirLogin: () => false,
  };

  vm.runInNewContext(dashboardScript, context);
  return { context, resumo };
}

test('dashboard mostra o resumo dos chamados após o carregamento', async () => {
  const { context, resumo } = criarContexto({
    get: async () => [
      { status: 'Aberto' },
      { status: 'Concluido' },
      { status: 'Em andamento' },
    ],
  });

  await vm.runInNewContext('carregarResumo()', context);

  assert.equal(resumo.attributes['aria-busy'], 'false');
  assert.equal(resumo.children.length, 2);
  assert.equal(resumo.children[0].children[0].textContent, '3');
  assert.equal(resumo.children[0].children[1].textContent, 'Chamados totais');
  assert.equal(resumo.children[1].children[0].textContent, '2');
  assert.equal(resumo.children[1].children[1].textContent, 'Em andamento');
});

test('dashboard anuncia falha e permite tentar carregar novamente', async () => {
  let falhar = true;
  const { context, resumo } = criarContexto({
    get: async () => {
      if (falhar) throw new Error('Falha de rede');
      return [];
    },
  });

  await vm.runInNewContext('carregarResumo()', context);

  const erro = resumo.children[0];
  assert.equal(erro.attributes.role, 'alert');
  assert.equal(erro.attributes['aria-live'], 'assertive');
  assert.equal(erro.children[0].textContent, 'Não foi possível carregar seus chamados.');
  assert.equal(erro.children[1].textContent, 'Tentar novamente');
  assert.equal(resumo.attributes['aria-busy'], 'false');

  falhar = false;
  await erro.children[1].listeners.click();

  assert.equal(resumo.children.length, 2);
  assert.equal(resumo.children[0].children[0].textContent, '0');
});
