const test = require('node:test');
const assert = require('node:assert/strict');

const db = require('../database/connection');
const usuarioController = require('../controllers/usuarioController');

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

test('login deve rejeitar credenciais vazias com 400', async () => {
  const originalQuery = db.query;
  db.query = async () => [[]];

  try {
    const req = { body: { email: '', senha: '' } };
    const res = makeRes();

    await usuarioController.login(req, res, () => {});

    assert.equal(res.statusCode, 400);
    assert.equal(res.payload.mensagem, 'E-mail e senha são obrigatórios');
  } finally {
    db.query = originalQuery;
  }
});

test('criar deve retornar 400 quando o e-mail já existe', async () => {
  const originalQuery = db.query;
  db.query = async () => {
    const err = new Error('duplicate entry');
    err.code = 'ER_DUP_ENTRY';
    throw err;
  };

  try {
    const req = {
      body: {
        nome: 'Ana',
        email: 'ana@teste.com',
        senha: '123456',
        confirmarSenha: '123456',
      },
    };
    const res = makeRes();

    await usuarioController.criar(req, res, () => {});

    assert.equal(res.statusCode, 400);
    assert.equal(res.payload.mensagem, 'Este e-mail já está cadastrado.');
  } finally {
    db.query = originalQuery;
  }
});

test('criar deve retornar 400 quando a confirmação da senha for diferente', async () => {
  const originalQuery = db.query;
  db.query = async () => {
    return [[]];
  };

  try {
    const req = {
      body: {
        nome: 'Ana',
        email: 'ana@teste.com',
        senha: '123456',
        confirmarSenha: '654321',
      },
    };
    const res = makeRes();

    await usuarioController.criar(req, res, () => {});

    assert.equal(res.statusCode, 400);
    assert.equal(res.payload.mensagem, 'As senhas não conferem.');
  } finally {
    db.query = originalQuery;
  }
});

test('atualizarPerfil deve validar nome e e-mail antes de atualizar', async () => {
  const originalQuery = db.query;
  let consultas = 0;
  db.query = async () => {
    consultas += 1;
    return [[]];
  };

  try {
    const req = { body: { nome: 'Ana', email: 'email-invalido' }, usuario: { id: 7 } };
    const res = makeRes();

    await usuarioController.atualizarPerfil(req, res, () => {});

    assert.equal(res.statusCode, 400);
    assert.equal(res.payload.mensagem, 'Informe um nome e um e-mail válidos.');
    assert.equal(consultas, 0);
  } finally {
    db.query = originalQuery;
  }
});

test('atualizarPerfil salva os dados e retorna um token com o nome atualizado', async () => {
  const originalQuery = db.query;
  const originalSecret = process.env.JWT_SECRET;
  const jwt = require('jsonwebtoken');
  process.env.JWT_SECRET = 'teste-perfil';
  const consultas = [];
  db.query = async (sql, parametros) => {
    consultas.push([sql, parametros]);
    return [[{ id: 7 }]];
  };

  try {
    const req = {
      body: { nome: 'Ana Silva', email: 'ana.silva@teste.com' },
      usuario: { id: 7 },
    };
    const res = makeRes();

    await usuarioController.atualizarPerfil(req, res, () => {});

    assert.equal(res.statusCode, null);
    assert.deepEqual(
      { id: res.payload.id, nome: res.payload.nome, email: res.payload.email },
      { id: 7, nome: 'Ana Silva', email: 'ana.silva@teste.com' }
    );
    assert.equal(jwt.verify(res.payload.token, process.env.JWT_SECRET).nome, 'Ana Silva');
    assert.equal(consultas.length, 2);
    assert.deepEqual(consultas[1][1], ['Ana Silva', 'ana.silva@teste.com', 7]);
  } finally {
    db.query = originalQuery;
    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;
  }
});

test('obterPreferencias retorna o tema do usuário autenticado', async () => {
  const originalQuery = db.query;
  let consulta;
  db.query = async (sql, parametros) => {
    consulta = [sql, parametros];
    return [[{ tema: 'escuro' }]];
  };

  try {
    const res = makeRes();
    await usuarioController.obterPreferencias({ usuario: { id: 7 } }, res, () => {});

    assert.deepEqual(res.payload, { tema: 'escuro' });
    assert.deepEqual(consulta[1], [7]);
  } finally {
    db.query = originalQuery;
  }
});

test('atualizarPreferencias valida o tema antes de persistir', async () => {
  const originalQuery = db.query;
  let consultas = 0;
  db.query = async () => {
    consultas += 1;
    return [{ affectedRows: 1 }];
  };

  try {
    const res = makeRes();
    await usuarioController.atualizarPreferencias({
      body: { tema: 'azul' },
      usuario: { id: 7 },
    }, res, () => {});

    assert.equal(res.statusCode, 400);
    assert.equal(res.payload.mensagem, 'Selecione um tema válido.');
    assert.equal(consultas, 0);
  } finally {
    db.query = originalQuery;
  }
});

test('atualizarPreferencias salva as escolhas do usuário autenticado', async () => {
  const originalQuery = db.query;
  const consultas = [];
  db.query = async (sql, parametros) => {
    consultas.push([sql, parametros]);
    return sql.startsWith('SELECT') ? [[{ id: 7 }]] : [{ affectedRows: 1 }];
  };

  try {
    const res = makeRes();
    await usuarioController.atualizarPreferencias({
      body: { tema: 'escuro' },
      usuario: { id: 7 },
    }, res, () => {});

    assert.deepEqual(res.payload, { tema: 'escuro' });
    assert.equal(consultas.length, 2);
    assert.deepEqual(consultas[0][1], [7]);
    assert.deepEqual(consultas[1][1], ['pt-BR', 'escuro', 7]);
  } finally {
    db.query = originalQuery;
  }
});

test('alterarSenha exige senha atual e nova senha com pelo menos 8 caracteres', async () => {
  const originalQuery = db.query;
  let consultas = 0;
  db.query = async () => {
    consultas += 1;
    return [[]];
  };

  try {
    const req = {
      body: { senhaAtual: 'senha-antiga', novaSenha: 'curta', confirmarSenha: 'curta' },
      usuario: { id: 7 },
    };
    const res = makeRes();

    await usuarioController.alterarSenha(req, res, () => {});

    assert.equal(res.statusCode, 400);
    assert.equal(res.payload.mensagem, 'A nova senha deve ter pelo menos 8 caracteres.');
    assert.equal(consultas, 0);
  } finally {
    db.query = originalQuery;
  }
});

test('alterarSenha rejeita senha atual incorreta sem atualizar a conta', async () => {
  const originalQuery = db.query;
  const originalCompare = require('bcryptjs').compare;
  const bcrypt = require('bcryptjs');
  const consultas = [];
  db.query = async (sql, parametros) => {
    consultas.push([sql, parametros]);
    return [[{ senha_hash: 'hash-atual' }]];
  };
  bcrypt.compare = async () => false;

  try {
    const req = {
      body: {
        senhaAtual: 'senha-incorreta',
        novaSenha: 'nova-senha-segura',
        confirmarSenha: 'nova-senha-segura',
      },
      usuario: { id: 7 },
    };
    const res = makeRes();

    await usuarioController.alterarSenha(req, res, () => {});

    assert.equal(res.statusCode, 400);
    assert.equal(res.payload.mensagem, 'A senha atual está incorreta.');
    assert.equal(consultas.length, 1);
  } finally {
    db.query = originalQuery;
    bcrypt.compare = originalCompare;
  }
});

test('alterarSenha verifica senha atual e persiste somente o hash da nova senha', async () => {
  const bcrypt = require('bcryptjs');
  const originalQuery = db.query;
  const originalCompare = bcrypt.compare;
  const originalHash = bcrypt.hash;
  const consultas = [];
  db.query = async (sql, parametros) => {
    consultas.push([sql, parametros]);
    return sql.startsWith('SELECT') ? [[{ senha_hash: 'hash-atual' }]] : [{ affectedRows: 1 }];
  };
  bcrypt.compare = async (senha, hash) => senha === 'senha-atual' && hash === 'hash-atual';
  bcrypt.hash = async (senha, fator) => `${senha}-hash-${fator}`;

  try {
    const req = {
      body: {
        senhaAtual: 'senha-atual',
        novaSenha: 'nova-senha-segura',
        confirmarSenha: 'nova-senha-segura',
      },
      usuario: { id: 7 },
    };
    const res = makeRes();

    await usuarioController.alterarSenha(req, res, () => {});

    assert.equal(res.payload.mensagem, 'Senha alterada com sucesso.');
    assert.equal(consultas.length, 2);
    assert.deepEqual(consultas[1][1], ['nova-senha-segura-hash-10', 7]);
  } finally {
    db.query = originalQuery;
    bcrypt.compare = originalCompare;
    bcrypt.hash = originalHash;
  }
});
