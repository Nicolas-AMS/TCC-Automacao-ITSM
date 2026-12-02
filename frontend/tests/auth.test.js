const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const authScript = fs.readFileSync(path.join(__dirname, '../js/auth.js'), 'utf8');

function criarContexto(token = null, pathname = '/chamado.html') {
  const dadosSessao = new Map();
  const navegacao = [];
  const classesDocumento = new Set();
  const eventosDocumento = [];
  const linkAreaUsuario = { href: 'login.html', textContent: 'Entrar' };
  const location = {
    pathname,
    replace(destino) {
      navegacao.push(destino);
    },
  };
  const context = {
    document: {
      documentElement: {
        classList: {
          add: (classe) => classesDocumento.add(classe),
        },
      },
      querySelector: (seletor) => (
        seletor === '.site-sign-in' ? linkAreaUsuario : null
      ),
      addEventListener: (...argumentos) => eventosDocumento.push(argumentos),
    },
    localStorage: {
      getItem: (chave) => (chave === 'token' ? token : null),
      removeItem: () => {},
    },
    sessionStorage: {
      getItem: (chave) => dadosSessao.get(chave) ?? null,
      setItem: (chave, valor) => dadosSessao.set(chave, valor),
      removeItem: (chave) => dadosSessao.delete(chave),
    },
    window: { location },
  };
  vm.runInNewContext(authScript, context);
  return {
    context,
    dadosSessao,
    navegacao,
    classesDocumento,
    eventosDocumento,
    linkAreaUsuario,
  };
}

test('exigirLogin redireciona visitantes para autenticação', () => {
  const { context, dadosSessao, navegacao } = criarContexto();

  assert.equal(vm.runInNewContext('exigirLogin()', context), false);
  assert.equal(dadosSessao.has('paginaAposLogin'), false);
  assert.deepEqual(navegacao, ['login.html']);
});

test('exigirLogin não mantém destino de página protegida após autenticação', () => {
  const { context, dadosSessao, navegacao } = criarContexto();
  context.window.location.pathname = '/configuracoes.html';

  assert.equal(vm.runInNewContext('exigirLogin()', context), false);
  assert.equal(dadosSessao.has('paginaAposLogin'), false);
  assert.deepEqual(navegacao, ['login.html']);
});

test('exigirLogin exige autenticação para a central de atendimento', () => {
  const { context, dadosSessao, navegacao } = criarContexto();
  context.window.location.pathname = '/central.html';

  assert.equal(vm.runInNewContext('exigirLogin()', context), false);
  assert.equal(dadosSessao.has('paginaAposLogin'), false);
  assert.deepEqual(navegacao, ['login.html']);
});

test('exigirLogin permite continuar quando há token', () => {
  const { context, navegacao, classesDocumento, eventosDocumento } = criarContexto('jwt-valido');

  assert.equal(vm.runInNewContext('exigirLogin()', context), true);
  assert.equal(classesDocumento.has('usuario-autenticado'), true);
  assert.equal(eventosDocumento.length, 1);
  assert.equal(eventosDocumento[0][0], 'DOMContentLoaded');
  assert.deepEqual(navegacao, []);
});

test('não marca visitante como autenticado quando não há token', () => {
  const { classesDocumento } = criarContexto();

  assert.equal(classesDocumento.has('usuario-autenticado'), false);
});

test('redireciona usuário autenticado da página pública para o dashboard', () => {
  const {
    navegacao,
    eventosDocumento,
    classesDocumento,
  } = criarContexto('jwt-valido', '/index.html');

  assert.equal(classesDocumento.has('usuario-autenticado'), false);
  assert.deepEqual(navegacao, ['dashboard.html']);
  assert.equal(eventosDocumento.length, 0);
});

test('redirecionarAposLogin abre o dashboard e limpa o destino anterior', () => {
  const { context, dadosSessao, navegacao } = criarContexto();
  dadosSessao.set('paginaAposLogin', 'chamado.html');

  vm.runInNewContext('redirecionarAposLogin()', context);

  assert.deepEqual(navegacao, ['dashboard.html']);
  assert.equal(dadosSessao.has('paginaAposLogin'), false);
});

test('aplicarPreferenciasSite mantém a interface em português e atualiza o tema', () => {
  const dadosLocais = new Map();
  const eventos = [];
  const textos = [{ nodeValue: 'Meus chamados' }];
  let proximoTexto = 0;
  const context = {
    document: {
      body: null,
      title: 'Meus chamados',
      documentElement: { dataset: {} },
      addEventListener: () => {},
      createTreeWalker: () => ({
        nextNode: () => textos[proximoTexto++] || null,
      }),
      querySelectorAll: () => [],
    },
    localStorage: {
      getItem: () => null,
      setItem: (chave, valor) => dadosLocais.set(chave, valor),
      removeItem: (chave) => dadosLocais.delete(chave),
    },
    sessionStorage: {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
    },
    window: {
      location: { pathname: '/configuracoes.html', replace: () => {} },
      dispatchEvent: (evento) => eventos.push(evento),
    },
    NodeFilter: { SHOW_TEXT: 4 },
    CustomEvent: function CustomEvent(tipo, opcoes) {
      this.type = tipo;
      this.detail = opcoes.detail;
    },
  };

  vm.runInNewContext(authScript, context);
  vm.runInNewContext(
    'aplicarPreferenciasSite({ tema: "escuro" })',
    context
  );

  assert.equal(context.document.documentElement.lang, 'pt-BR');
  assert.equal(context.document.documentElement.dataset.theme, 'dark');
  assert.equal(context.document.title, 'Meus chamados');
  assert.equal(textos[0].nodeValue, 'Meus chamados');
  assert.equal(dadosLocais.get('preferenciaTema'), 'escuro');
  assert.equal(eventos[0].type, 'preferencias-site-carregadas');
  assert.deepEqual(
    { ...eventos[0].detail },
    { idioma: 'pt-BR', tema: 'escuro' }
  );
});

test('redirecionarAposLogin sempre abre o dashboard, mesmo com destino inválido', () => {
  const { context, navegacao } = criarContexto();
  context.sessionStorage.setItem('paginaAposLogin', 'https://exemplo.com');

  vm.runInNewContext('redirecionarAposLogin()', context);

  assert.deepEqual(navegacao, ['dashboard.html']);
});
