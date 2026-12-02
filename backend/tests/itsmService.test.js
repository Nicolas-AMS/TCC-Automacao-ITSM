const test = require('node:test');
const assert = require('node:assert/strict');

const axios = require('axios');
const itsmService = require('../services/itsmService');

function definirAmbiente(url, token) {
  const anterior = {
    url: process.env.ITSM_API_URL,
    token: process.env.ITSM_API_TOKEN,
  };
  if (url === undefined) delete process.env.ITSM_API_URL;
  else process.env.ITSM_API_URL = url;
  if (token === undefined) delete process.env.ITSM_API_TOKEN;
  else process.env.ITSM_API_TOKEN = token;
  return () => {
    if (anterior.url === undefined) delete process.env.ITSM_API_URL;
    else process.env.ITSM_API_URL = anterior.url;
    if (anterior.token === undefined) delete process.env.ITSM_API_TOKEN;
    else process.env.ITSM_API_TOKEN = anterior.token;
  };
}

test('criarTicket mantém resposta simulada sem URL de integração', async () => {
  const restaurarAmbiente = definirAmbiente(undefined, undefined);
  try {
    const ticket = await itsmService.criarTicket({ titulo: 'Acesso indisponível' });
    assert.match(ticket.id, /^SIMULADO-/);
    assert.equal(ticket.status, 'Aberto');
  } finally {
    restaurarAmbiente();
  }
});

test('criarTicket envia incidente no formato ServiceNow e retorna seus identificadores', async () => {
  const restaurarAmbiente = definirAmbiente(
    'https://exemplo.service-now.com/api/now/table/incident',
    'token-teste'
  );
  const originalPost = axios.post;
  let requisicao;
  axios.post = async (...args) => {
    requisicao = args;
    return {
      data: {
        result: {
          sys_id: 'abc123',
          number: 'INC0010001',
          state: '1',
        },
      },
    };
  };

  try {
    const ticket = await itsmService.criarTicket({
      titulo: 'Computador lento',
      resumo: 'Uso elevado de CPU',
      categoria: 'Computadores e hardware',
      prioridade: 'Alta',
    });

    assert.deepEqual(requisicao[1], {
      short_description: 'Computador lento',
      description: 'Uso elevado de CPU',
      category: 'hardware',
      priority: '2',
    });
    assert.equal(requisicao[0], process.env.ITSM_API_URL);
    assert.equal(requisicao[2].headers.Authorization, 'Bearer token-teste');
    assert.equal(requisicao[2].timeout, 10000);
    assert.deepEqual(ticket, { id: 'abc123', numero: 'INC0010001', status: '1' });
  } finally {
    axios.post = originalPost;
    restaurarAmbiente();
  }
});

test('criarTicket exige token quando a URL do ServiceNow está configurada', async () => {
  const restaurarAmbiente = definirAmbiente(
    'https://exemplo.service-now.com/api/now/table/incident',
    undefined
  );
  try {
    await assert.rejects(
      itsmService.criarTicket({ titulo: 'Teste' }),
      /ITSM_API_TOKEN deve ser configurado/
    );
  } finally {
    restaurarAmbiente();
  }
});

test('criarTicket rejeita resposta sem sys_id', async () => {
  const restaurarAmbiente = definirAmbiente(
    'https://exemplo.service-now.com/api/now/table/incident',
    'token-teste'
  );
  const originalPost = axios.post;
  axios.post = async () => ({ data: { result: { number: 'INC0010001' } } });

  try {
    await assert.rejects(
      itsmService.criarTicket({ titulo: 'Teste' }),
      /não contém o identificador do incidente/
    );
  } finally {
    axios.post = originalPost;
    restaurarAmbiente();
  }
});
