const test = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const db = require('../database/connection');
const agenteController = require('../controllers/agenteController');

function makeRes() {
  return {
    statusCode: null,
    payload: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.payload = payload;
      return this;
    },
  };
}

test('autenticarAgente verifica o hash do token pareado', async () => {
  const originalQuery = db.query;
  const token = 'a'.repeat(64);
  let parametros;
  db.query = async (_sql, valores) => {
    parametros = valores;
    return [[{ id: 4, usuario_id: 7 }]];
  };

  try {
    const req = { headers: { authorization: `Bearer ${token}` } };
    let avancou = false;
    await agenteController.autenticarAgente(req, makeRes(), () => { avancou = true; });

    assert.equal(parametros[0], createHash('sha256').update(token).digest('hex'));
    assert.deepEqual(req.agente, { id: 4, usuario_id: 7 });
    assert.equal(avancou, true);
  } finally {
    db.query = originalQuery;
  }
});

test('registrarColeta associa os dados ao chamado da fila, não ao ID enviado pelo agente', async () => {
  const originalGetConnection = db.getConnection;
  const consultas = [];
  let confirmada = false;
  let liberada = false;
  const conexao = {
    async beginTransaction() {},
    async query(sql, parametros) {
      consultas.push([sql, parametros]);
      if (sql.startsWith('SELECT chamado_id')) {
        return [[{ chamado_id: 120, status: 'coletando' }]];
      }
      return [{ affectedRows: 1 }];
    },
    async commit() { confirmada = true; },
    async rollback() {},
    release() { liberada = true; },
  };
  db.getConnection = async () => conexao;

  try {
    const res = makeRes();
    await agenteController.registrarColeta({
      params: { id: '9' },
      agente: { id: 4, usuario_id: 7 },
      body: {
        chamadoId: 9999,
        cpu: { uso_percentual: 25 },
        ram: { uso_percentual: 40 },
        disco: { uso_percentual: 50 },
        rede: {},
        sistema: {},
        processos: [],
      },
    }, res, (err) => { throw err; });

    assert.equal(consultas[0][1].includes(9999), false);
    assert.equal(consultas[1][1][0], 120);
    assert.match(consultas[2][0], /SET status = 'concluida'/);
    assert.equal(confirmada, true);
    assert.equal(liberada, true);
    assert.equal(res.statusCode, null);
  } finally {
    db.getConnection = originalGetConnection;
  }
});

test('registrarColeta rejeita campos técnicos ausentes antes de acessar o banco', async () => {
  const originalGetConnection = db.getConnection;
  db.getConnection = async () => {
    throw new Error('Não deveria abrir conexão');
  };

  try {
    const res = makeRes();
    await agenteController.registrarColeta({
      params: { id: '9' },
      agente: { id: 4, usuario_id: 7 },
      body: { cpu: {}, ram: {} },
    }, res, (err) => { throw err; });

    assert.equal(res.statusCode, 400);
  } finally {
    db.getConnection = originalGetConnection;
  }
});

test('obterColeta limita a análise ao chamado do usuário autenticado', async () => {
  const originalQuery = db.query;
  let parametros;
  db.query = async (_sql, valores) => {
    parametros = valores;
    return [[{
      status: 'concluida',
      cpu: { uso_percentual: 95 },
      ram: { uso_percentual: 35 },
      disco: { uso_percentual: 40 },
    }]];
  };

  try {
    const res = makeRes();
    await agenteController.obterColeta({
      params: { id: '1' },
      usuario: { id: 7 },
    }, res, (err) => { throw err; });

    assert.deepEqual(parametros, [1, 7]);
    assert.equal(res.payload.analise.resultado, 'atencao');
    assert.equal(res.payload.analise.alertas[0].componente, 'CPU');
  } finally {
    db.query = originalQuery;
  }
});
