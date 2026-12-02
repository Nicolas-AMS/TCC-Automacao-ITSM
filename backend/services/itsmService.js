const axios = require('axios');

module.exports = {
  async criarTicket({ titulo, resumo, categoria, prioridade }) {
    if (!process.env.ITSM_API_URL) {
      return { id: `SIMULADO-${Date.now()}`, status: 'Aberto' };
    }

    const token = process.env.ITSM_API_TOKEN;
    if (!token) {
      throw new Error('ITSM_API_TOKEN deve ser configurado para integrar com o ServiceNow.');
    }

    const categoriaServiceNow = mapearCategoria(categoria);
    const prioridadeServiceNow = mapearPrioridade(prioridade);
    const resposta = await axios.post(
      process.env.ITSM_API_URL,
      {
        short_description: titulo,
        description: resumo || '',
        ...(categoriaServiceNow ? { category: categoriaServiceNow } : {}),
        ...(prioridadeServiceNow ? { priority: prioridadeServiceNow } : {}),
      },
      {
        timeout: 10000,
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
      }
    );

    const resultado = resposta.data?.result;
    if (!resultado?.sys_id) {
      throw new Error('A resposta do ServiceNow não contém o identificador do incidente.');
    }

    return {
      id: resultado.sys_id,
      numero: resultado.number,
      status: resultado.state,
    };
  },
};

function mapearCategoria(categoria) {
  const normalizada = String(categoria).trim().toLocaleLowerCase('pt-BR');
  const categorias = {
    hardware: 'hardware',
    'computadores e hardware': 'hardware',
    software: 'software',
    'sistemas e aplicativos': 'software',
    rede: 'network',
    'rede e conectividade': 'network',
    'acesso e contas': 'inquiry',
    'solicitação de serviço': 'inquiry',
  };
  return categorias[normalizada];
}

function mapearPrioridade(prioridade) {
  const prioridades = {
    Critica: '1',
    Alta: '2',
    Media: '3',
    Baixa: '4',
  };
  return prioridades[prioridade];
}
