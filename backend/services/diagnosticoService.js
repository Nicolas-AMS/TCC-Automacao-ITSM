const db = require('../database/connection');

function obterPercentual(dados, componente) {
  const percentual = Number(dados[componente]?.uso_percentual);
  return Number.isFinite(percentual) && percentual >= 0 && percentual <= 100
    ? percentual
    : null;
}

// Combina relato do usuario + conversa com IA + dados tecnicos do agente
module.exports = {
  analisarHardware(dados) {
    const alertas = [];
    const cpu = obterPercentual(dados, 'cpu');
    const ram = obterPercentual(dados, 'ram');
    const disco = obterPercentual(dados, 'disco');

    if (cpu !== null && cpu >= 90) {
      alertas.push({ componente: 'CPU', percentual: cpu, nivel: 'alto' });
    }
    if (ram !== null && ram >= 90) {
      alertas.push({ componente: 'Memória RAM', percentual: ram, nivel: 'alto' });
    } else if (ram !== null && ram >= 80) {
      alertas.push({ componente: 'Memória RAM', percentual: ram, nivel: 'atencao' });
    }
    if (disco !== null && disco >= 90) {
      alertas.push({ componente: 'Disco', percentual: disco, nivel: 'alto' });
    } else if (disco !== null && disco >= 80) {
      alertas.push({ componente: 'Disco', percentual: disco, nivel: 'atencao' });
    }

    const medicoesDisponiveis = [cpu, ram, disco].filter((valor) => valor !== null).length;
    return {
      resultado: medicoesDisponiveis === 0
        ? 'sem_dados'
        : alertas.length
          ? 'atencao'
          : 'sem_alertas',
      alertas,
      mensagem: medicoesDisponiveis === 0
        ? 'Não foi possível avaliar CPU, memória ou disco com os dados coletados.'
        : alertas.length
          ? 'Foram detectados níveis elevados de uso. Isso é uma indicação inicial, não um diagnóstico definitivo.'
          : 'As medições de CPU, memória e disco estão abaixo dos limites de atenção definidos; isso não exclui outros problemas.',
    };
  },

  async montarRelatorio({ titulo, descricao, historico, respostaIA, dadosTecnicos, analiseHardware }) {
    return {
      titulo,
      resumo: descricao,
      categoria: respostaIA.categoria || 'Nao classificado',
      prioridade: respostaIA.prioridade || 'Media',
      possiveisCausas: respostaIA.possiveisCausas || [],
      possiveisSolucoes: respostaIA.possiveisSolucoes || [],
      historicoConversa: historico,
      dadosTecnicos: dadosTecnicos || null,
      analiseHardware: analiseHardware || null,
    };
  },

  async registrarDadosTecnicos(dadosTecnicos) {
    await db.query(
      `INSERT INTO dados_tecnicos (chamado_id, cpu, ram, disco, rede, sistema, processos)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        dadosTecnicos.chamadoId || null,
        JSON.stringify(dadosTecnicos.cpu || {}),
        JSON.stringify(dadosTecnicos.ram || {}),
        JSON.stringify(dadosTecnicos.disco || {}),
        JSON.stringify(dadosTecnicos.rede || {}),
        JSON.stringify(dadosTecnicos.sistema || {}),
        JSON.stringify(dadosTecnicos.processos || {}),
      ]
    );
  },
};
