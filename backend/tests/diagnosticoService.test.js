const test = require('node:test');
const assert = require('node:assert/strict');
const diagnosticoService = require('../services/diagnosticoService');

test('analisarHardware sinaliza níveis elevados de CPU, RAM e disco', () => {
  const analise = diagnosticoService.analisarHardware({
    cpu: { uso_percentual: 93 },
    ram: { uso_percentual: 88 },
    disco: { uso_percentual: 97 },
  });

  assert.equal(analise.resultado, 'atencao');
  assert.deepEqual(
    analise.alertas.map(({ componente, nivel }) => [componente, nivel]),
    [['CPU', 'alto'], ['Memória RAM', 'atencao'], ['Disco', 'alto']]
  );
});

test('analisarHardware não sinaliza percentuais abaixo dos limites definidos', () => {
  const analise = diagnosticoService.analisarHardware({
    cpu: { uso_percentual: 60 },
    ram: { uso_percentual: 79 },
    disco: { uso_percentual: 79 },
  });

  assert.equal(analise.resultado, 'sem_alertas');
  assert.deepEqual(analise.alertas, []);
});

test('analisarHardware ignora métricas ausentes ou inválidas', () => {
  const analise = diagnosticoService.analisarHardware({
    cpu: { uso_percentual: 130 },
    ram: {},
    disco: {},
  });

  assert.equal(analise.resultado, 'sem_dados');
  assert.deepEqual(analise.alertas, []);
});

test('montarRelatorio inclui os dados técnicos e a análise inicial', async () => {
  const dadosTecnicos = {
    cpu: { uso_percentual: 91 },
    ram: { uso_percentual: 60 },
    disco: { uso_percentual: 70 },
  };
  const analiseHardware = diagnosticoService.analisarHardware(dadosTecnicos);
  const relatorio = await diagnosticoService.montarRelatorio({
    titulo: 'Computador lento',
    descricao: 'A inicialização está lenta.',
    historico: [{ autor: 'usuario', texto: 'Há uma semana.' }],
    respostaIA: {
      categoria: 'Hardware',
      prioridade: 'Alta',
      possiveisCausas: ['Uso elevado da CPU'],
      possiveisSolucoes: ['Verificar processos em segundo plano'],
    },
    dadosTecnicos,
    analiseHardware,
  });

  assert.equal(relatorio.categoria, 'Hardware');
  assert.equal(relatorio.prioridade, 'Alta');
  assert.equal(relatorio.dadosTecnicos.cpu.uso_percentual, 91);
  assert.equal(relatorio.analiseHardware.resultado, 'atencao');
});
