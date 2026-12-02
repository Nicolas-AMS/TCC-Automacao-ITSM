const test = require('node:test');
const assert = require('node:assert/strict');

const db = require('../database/connection');
const chamadoController = require('../controllers/chamadoController');
const itsmService = require('../services/itsmService');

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

test('atualizarStatus rejeita status inválido sem abrir transação', async () => {
  const originalGetConnection = db.getConnection;
  let conexoes = 0;
  db.getConnection = async () => {
    conexoes += 1;
    throw new Error('A conexão não deveria ser solicitada');
  };

  try {
    const res = makeRes();
    await chamadoController.atualizarStatus({
      params: { id: '12' },
      body: { status: 'Cancelado' },
      usuario: { id: 7 },
    }, res, () => {});

    assert.equal(res.statusCode, 400);
    assert.equal(conexoes, 0);
  } finally {
    db.getConnection = originalGetConnection;
  }
});

test('atualizarStatus grava a alteração e o histórico na mesma transação', async () => {
  const originalGetConnection = db.getConnection;
  const consultas = [];
  let confirmada = false;
  let liberada = false;
  const conexao = {
    async beginTransaction() {},
    async query(sql, parametros) {
      consultas.push([sql, parametros]);
      if (sql.startsWith('SELECT')) {
        return [[{ id: 120, numero_usuario: 12, status: 'Aberto' }]];
      }
      return [{ affectedRows: 1 }];
    },
    async commit() {
      confirmada = true;
    },
    async rollback() {
      throw new Error('Não deveria desfazer uma transação confirmada');
    },
    release() {
      liberada = true;
    },
  };
  db.getConnection = async () => conexao;

  try {
    const res = makeRes();
    await chamadoController.atualizarStatus({
      params: { id: '12' },
      body: { status: 'Em andamento' },
      usuario: { id: 7 },
    }, res, (err) => {
      throw err;
    });

    assert.deepEqual(res.payload, { id: 12, status: 'Em andamento' });
    assert.equal(confirmada, true);
    assert.equal(liberada, true);
    assert.equal(consultas.length, 3);
    assert.deepEqual(consultas[0][1], [12, 7]);
    assert.deepEqual(consultas[1][1], ['Em andamento', 120]);
    assert.deepEqual(consultas[2][1], [120, 7, 'Aberto', 'Em andamento']);
  } finally {
    db.getConnection = originalGetConnection;
  }
});

test('atualizarStatus não permite alterar chamado de outro usuário', async () => {
  const originalGetConnection = db.getConnection;
  const consultas = [];
  let desfeita = false;
  const conexao = {
    async beginTransaction() {},
    async query(sql, parametros) {
      consultas.push([sql, parametros]);
      return [[]];
    },
    async commit() {},
    async rollback() {
      desfeita = true;
    },
    release() {},
  };
  db.getConnection = async () => conexao;

  try {
    const res = makeRes();
    await chamadoController.atualizarStatus({
      params: { id: '12' },
      body: { status: 'Concluido' },
      usuario: { id: 99 },
    }, res, (err) => {
      throw err;
    });

    assert.equal(res.statusCode, 404);
    assert.equal(desfeita, true);
    assert.deepEqual(consultas[0][1], [12, 99]);
    assert.equal(consultas.length, 1);
  } finally {
    db.getConnection = originalGetConnection;
  }
});

test('listarHistorico retorna eventos apenas do chamado pertencente ao usuário', async () => {
  const originalQuery = db.query;
  let consulta;
  db.query = async (sql, parametros) => {
    consulta = [sql, parametros];
    return [[
      { id: 2, statusAnterior: 'Aberto', statusNovo: 'Em andamento', alteradoPor: 'Ana' },
    ]];
  };

  try {
    const res = makeRes();
    await chamadoController.listarHistorico({
      params: { id: '12' },
      usuario: { id: 7 },
    }, res, (err) => {
      throw err;
    });

    assert.equal(consulta[1][0], 12);
    assert.equal(consulta[1][1], 7);
    assert.match(consulta[0], /c\.numero_usuario = \? AND c\.usuario_id = \?/);
    assert.equal(res.payload.length, 1);
    assert.equal(res.payload[0].statusNovo, 'Em andamento');
  } finally {
    db.query = originalQuery;
  }
});

test('criar gera número por usuário e associa o sys_id ao ID interno do chamado', async () => {
  const originalQuery = db.query;
  const originalGetConnection = db.getConnection;
  const originalCriarTicket = itsmService.criarTicket;
  const consultas = [];
  const consultasTransacao = [];
  let confirmada = false;
  let liberada = false;
  const conexao = {
    async beginTransaction() {},
    async query(sql, parametros) {
      consultasTransacao.push([sql, parametros]);
      if (sql.startsWith('SELECT id FROM usuarios')) return [[{ id: 7 }]];
      if (sql.startsWith('SELECT COALESCE')) return [[{ proximo: 3 }]];
      return [{ insertId: 120 }];
    },
    async commit() {
      confirmada = true;
    },
    async rollback() {},
    release() {
      liberada = true;
    },
  };
  db.getConnection = async () => conexao;
  db.query = async (sql, parametros) => {
    consultas.push([sql, parametros]);
    return [{ affectedRows: 1 }];
  };
  itsmService.criarTicket = async () => ({
    id: 'sys-id-123',
    numero: 'INC0010001',
    status: '1',
  });

  try {
    const res = makeRes();
    await chamadoController.criar({
      body: {
        titulo: 'Computador lento',
        resumo: 'Uso elevado de CPU',
        categoria: 'Hardware',
        prioridade: 'Alta',
      },
      usuario: { id: 7 },
    }, res, (err) => {
      throw err;
    });

    assert.deepEqual(consultasTransacao[2][1], [7, 3, 'Computador lento', 'Uso elevado de CPU', 'Hardware', 'Alta']);
    assert.match(consultasTransacao[0][0], /FOR UPDATE/);
    assert.deepEqual(consultasTransacao[1][1], [7]);
    assert.match(consultasTransacao[3][0], /INSERT INTO coletas_hardware/);
    assert.deepEqual(consultasTransacao[3][1], [120, 7]);
    assert.deepEqual(consultas[0][1], ['sys-id-123', 120, 7]);
    assert.equal(confirmada, true);
    assert.equal(liberada, true);
    assert.equal(res.statusCode, 201);
    assert.equal(res.payload.id, 3);
    assert.equal(res.payload.ticketExterno.numero, 'INC0010001');
  } finally {
    db.query = originalQuery;
    db.getConnection = originalGetConnection;
    itsmService.criarTicket = originalCriarTicket;
  }
});

test('listar expõe o número por usuário como ID e filtra pelo proprietário', async () => {
  const originalQuery = db.query;
  let consulta;
  db.query = async (sql, parametros) => {
    consulta = [sql, parametros];
    return [[{ id: 1, titulo: 'Meu chamado' }]];
  };

  try {
    const res = makeRes();
    await chamadoController.listar({ usuario: { id: 7 } }, res, (err) => {
      throw err;
    });

    assert.match(consulta[0], /numero_usuario AS id/);
    assert.match(consulta[0], /WHERE c\.usuario_id = \?/);
    assert.deepEqual(consulta[1], [7]);
    assert.equal(res.payload[0].id, 1);
  } finally {
    db.query = originalQuery;
  }
});
