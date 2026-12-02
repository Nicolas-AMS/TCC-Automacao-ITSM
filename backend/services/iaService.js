const axios = require('axios');
const prompt = require('../../ia/prompt');
const baseConhecimento = require('../../ia/base_conhecimento.json');

// Responsavel por toda a comunicacao com a API de IA externa
module.exports = {
  async conversar({ titulo, descricao, historico, dadosTecnicos, analiseHardware }) {
    const historicoSeguro = Array.isArray(historico) ? historico : [];
    // Exemplo de integracao generica - troque pela API de IA que for usar
    // (Anthropic, OpenAI, etc). Aqui fica isolado do resto do sistema.
    if (!process.env.IA_API_KEY) {
      // Modo simulado, util para desenvolver o resto do sistema sem gastar API
      return simularResposta(historicoSeguro);
    }

    const mensagens = [
      {
        role: 'system',
        content: `${prompt.SYSTEM_PROMPT}\n\nBase de conhecimento de referência (problemas, sintomas, causas e procedimentos):\n${JSON.stringify(baseConhecimento)}\n\nDados técnicos coletados pelo agente (triagem, não diagnóstico definitivo):\n${JSON.stringify(dadosTecnicos || null)}\n\nAnálise inicial dos dados técnicos:\n${JSON.stringify(analiseHardware || null)}\n\nUse a base como apoio, não como diagnóstico definitivo. Considere os dados informados pelo usuário e pela coleta técnica, faça perguntas quando necessário e recomende somente procedimentos seguros e compatíveis com as políticas da organização.`,
      },
      { role: 'user', content: `Titulo: ${titulo}\nDescricao: ${descricao}` },
      ...historicoSeguro.map(h => ({
        role: h.autor === 'ia' ? 'assistant' : 'user',
        content: h.texto,
      })),
    ];

    const resposta = await axios.post(
      process.env.IA_API_URL,
      { messages: mensagens },
      { headers: { Authorization: `Bearer ${process.env.IA_API_KEY}` } }
    );

    return interpretarResposta(resposta.data);
  },
};

function simularResposta(historico) {
  const perguntas = [
    'Ha quanto tempo esse problema esta acontecendo?',
    'Isso acontece em algum programa especifico ou no sistema todo?',
    'Voce fez alguma alteracao recente no computador (instalacao, atualizacao)?',
  ];
  const passo = historico.filter(h => h.autor === 'ia').length;

  if (passo < perguntas.length) {
    return { mensagem: perguntas[passo], finalizado: false };
  }

  return {
    mensagem: 'Obrigado! Já tenho informações suficientes para montar o diagnóstico.',
    finalizado: true,
    categoria: 'Software',
    prioridade: 'Media',
  };
}

function interpretarResposta(dataApi) {
  // Adapte de acordo com o formato de resposta da API de IA escolhida
  return {
    mensagem: dataApi.mensagem || dataApi.text || '',
    finalizado: !!dataApi.finalizado,
    categoria: dataApi.categoria,
    prioridade: dataApi.prioridade,
    possiveisCausas: Array.isArray(dataApi.possiveisCausas) ? dataApi.possiveisCausas : [],
    possiveisSolucoes: Array.isArray(dataApi.possiveisSolucoes) ? dataApi.possiveisSolucoes : [],
  };
}
