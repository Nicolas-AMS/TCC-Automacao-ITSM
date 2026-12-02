const test = require('node:test');
const assert = require('node:assert/strict');
const { classificarPrioridade } = require('../js/triagem-demo');

test('triagem classifica impacto e urgência altos como prioridade crítica', () => {
  assert.equal(classificarPrioridade('alto', 'alto'), 'Crítica');
});

test('triagem classifica impacto ou urgência alta como prioridade alta', () => {
  assert.equal(classificarPrioridade('alto', 'baixo'), 'Alta');
  assert.equal(classificarPrioridade('baixo', 'alto'), 'Alta');
});

test('triagem reserva baixa prioridade para baixo impacto e baixa urgência', () => {
  assert.equal(classificarPrioridade('baixo', 'baixo'), 'Baixa');
});

test('triagem usa prioridade média para casos intermediários', () => {
  assert.equal(classificarPrioridade('medio', 'medio'), 'Média');
  assert.equal(classificarPrioridade('alto', 'medio'), 'Alta');
  assert.equal(classificarPrioridade('medio', 'baixo'), 'Média');
});
