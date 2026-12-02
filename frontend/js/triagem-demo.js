function classificarPrioridade(impacto, urgencia) {
  if (impacto === 'alto' && urgencia === 'alto') return 'Crítica';
  if (impacto === 'alto' || urgencia === 'alto') return 'Alta';
  if (impacto === 'baixo' && urgencia === 'baixo') return 'Baixa';
  return 'Média';
}

if (typeof module !== 'undefined') {
  module.exports = { classificarPrioridade };
}
