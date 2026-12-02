const chamadosDemonstrativos = [
  {
    id: 'DEMO-1001',
    titulo: 'Acesso intermitente ao sistema financeiro',
    categoria: 'Acesso e contas',
    prioridade: 'Alta',
    responsavel: 'Identidade e acesso',
    status: 'Em andamento',
    historico: ['Solicitação recebida pelo portal (exemplo)', 'Triagem sugeriu a fila Identidade e acesso'],
  },
  {
    id: 'DEMO-1002',
    titulo: 'Wi-Fi instável em uma estação',
    categoria: 'Rede e conectividade',
    prioridade: 'Média',
    responsavel: 'Service Desk Nível 1',
    status: 'Aberto',
    historico: ['Solicitação recebida por chat (simulado)', 'Classificada para avaliação inicial'],
  },
  {
    id: 'DEMO-1003',
    titulo: 'Instalação de aplicativo aprovado',
    categoria: 'Solicitação de serviço',
    prioridade: 'Baixa',
    responsavel: 'Workplace',
    status: 'Resolvido',
    historico: ['Solicitação recebida por e-mail (simulado)', 'Exemplo marcado como resolvido'],
  },
];

const artigosDemonstrativos = [
  {
    categoria: 'REDE',
    titulo: 'Sem acesso à internet',
    descricao: 'Roteiro inicial para diferenciar um problema local de uma indisponibilidade mais ampla.',
    termos: 'internet wi-fi wifi rede conexão conectividade',
    passos: [
      'Verifique se outros serviços ou dispositivos também estão sem conexão.',
      'Confira o estado do Wi-Fi ou do cabo e anote mensagens de erro.',
      'Não altere equipamentos corporativos; encaminhe à equipe de rede se persistir.',
    ],
  },
  {
    categoria: 'HARDWARE',
    titulo: 'Computador lento',
    descricao: 'Coleta inicial de sintomas sem alterar configurações do equipamento.',
    termos: 'computador lento lentidão travando cpu memória disco',
    passos: [
      'Anote quando começou e quais programas estavam em uso.',
      'Confira com suporte autorizado se há alertas de CPU, memória ou disco.',
      'Evite encerrar processos desconhecidos ou apagar arquivos do sistema.',
    ],
  },
  {
    categoria: 'ACESSO',
    titulo: 'Problemas para entrar em uma conta',
    descricao: 'Passos seguros para registrar uma falha de autenticação.',
    termos: 'senha acesso conta login autenticação autenticar bloqueio',
    passos: [
      'Confirme o endereço do serviço e registre o texto exato do erro.',
      'Verifique se a conta funciona em outro serviço corporativo autorizado.',
      'Nunca compartilhe sua senha; encaminhe o caso à equipe de identidade.',
    ],
  },
  {
    categoria: 'SISTEMAS',
    titulo: 'Aplicativo não inicia',
    descricao: 'Informações úteis para orientar o diagnóstico da equipe.',
    termos: 'aplicativo programa software sistema erro não inicia',
    passos: [
      'Registre o nome do aplicativo, horário e mensagem de erro.',
      'Verifique se há aviso de indisponibilidade ou atualização aprovada.',
      'Não reinstale o programa sem autorização do suporte.',
    ],
  },
];

if (exigirLogin()) {
const estadosChamado = ['Aberto', 'Em andamento', 'Resolvido'];
const filaEl = document.getElementById('ticket-queue');
const formularioSolicitacao = document.getElementById('intake-form');
const tituloSolicitacao = document.getElementById('request-title');
const descricaoSolicitacao = document.getElementById('request-description');
const canalSolicitacao = document.getElementById('request-channel');
const categoriaSolicitacao = document.getElementById('request-category');
const impactoSolicitacao = document.getElementById('request-impact');
const urgenciaSolicitacao = document.getElementById('request-urgency');
const prioridadeTriagem = document.getElementById('triage-priority');
const filaTriagem = document.getElementById('triage-team');
const anuncioDemo = document.getElementById('demo-announcements');

function anunciar(texto) {
  anuncioDemo.textContent = '';
  window.setTimeout(() => {
    anuncioDemo.textContent = texto;
  }, 20);
}

function obterFila(categoria) {
  const filas = {
    'Acesso e contas': 'Identidade e acesso',
    'Computadores e hardware': 'Workplace',
    'Rede e conectividade': 'Redes',
    'Sistemas e aplicativos': 'Aplicações',
    'Solicitação de serviço': 'Catálogo de serviços',
  };
  return filas[categoria] || 'Service Desk Nível 1';
}

function atualizarPreviaTriagem() {
  const prioridade = classificarPrioridade(
    impactoSolicitacao.value,
    urgenciaSolicitacao.value
  );
  prioridadeTriagem.textContent = `Prioridade ${prioridade.toLocaleLowerCase('pt-BR')}`;
  filaTriagem.textContent = `Fila sugerida: ${obterFila(categoriaSolicitacao.value)}`;
}

function criarCelula(texto) {
  const celula = document.createElement('td');
  celula.textContent = texto;
  return celula;
}

function renderizarFila() {
  filaEl.replaceChildren();

  chamadosDemonstrativos.forEach((chamado) => {
    const linha = document.createElement('tr');
    const identificador = document.createElement('td');
    const referencia = document.createElement('span');
    referencia.className = 'ticket-reference';
    referencia.textContent = chamado.id;
    const titulo = document.createElement('span');
    titulo.className = 'ticket-title';
    titulo.textContent = chamado.titulo;
    identificador.append(referencia, titulo);
    linha.append(
      identificador,
      criarCelula(chamado.categoria),
      criarCelula(chamado.prioridade),
      criarCelula(chamado.responsavel)
    );

    const celulaStatus = document.createElement('td');
    const status = document.createElement('span');
    status.className = 'ticket-status-badge';
    status.dataset.status = chamado.status;
    status.textContent = chamado.status;
    celulaStatus.appendChild(status);
    linha.appendChild(celulaStatus);

    const celulaAcao = document.createElement('td');
    const botao = document.createElement('button');
    botao.className = 'ticket-action';
    botao.type = 'button';
    botao.dataset.ticketId = chamado.id;
    botao.textContent = chamado.status === 'Resolvido' ? 'Ver histórico' : 'Avançar status';
    celulaAcao.appendChild(botao);
    linha.appendChild(celulaAcao);
    filaEl.appendChild(linha);

    const linhaHistorico = document.createElement('tr');
    linhaHistorico.className = 'ticket-history-row';
    const celulaHistorico = document.createElement('td');
    celulaHistorico.colSpan = 6;
    const listaHistorico = document.createElement('ul');
    chamado.historico.forEach((evento) => {
      const item = document.createElement('li');
      item.textContent = evento;
      listaHistorico.appendChild(item);
    });
    celulaHistorico.appendChild(listaHistorico);
    linhaHistorico.appendChild(celulaHistorico);
    filaEl.appendChild(linhaHistorico);
  });

  const abertos = chamadosDemonstrativos.filter(
    (chamado) => chamado.status !== 'Resolvido'
  ).length;
  document.getElementById('metric-open').textContent = String(abertos);
}

function renderizarArtigos(consulta = '') {
  const resultados = document.getElementById('knowledge-results');
  const termo = consulta.trim().toLocaleLowerCase('pt-BR');
  const artigos = artigosDemonstrativos.filter((artigo) =>
    `${artigo.titulo} ${artigo.descricao} ${artigo.termos}`
      .toLocaleLowerCase('pt-BR')
      .includes(termo)
  );

  resultados.replaceChildren();
  if (!artigos.length) {
    const vazio = document.createElement('p');
    vazio.className = 'knowledge-empty';
    vazio.textContent = 'Nenhum artigo demonstrativo corresponde à busca.';
    resultados.appendChild(vazio);
    return;
  }

  artigos.forEach((artigo) => {
    const cartao = document.createElement('article');
    cartao.className = 'desk-card knowledge-card';
    const categoria = document.createElement('span');
    categoria.className = 'catalog-category';
    categoria.textContent = artigo.categoria;
    const titulo = document.createElement('h3');
    titulo.textContent = artigo.titulo;
    const descricao = document.createElement('p');
    descricao.textContent = artigo.descricao;
    const passos = document.createElement('ul');
    artigo.passos.forEach((passo) => {
      const item = document.createElement('li');
      item.textContent = passo;
      passos.appendChild(item);
    });
    const feedback = document.createElement('button');
    feedback.className = 'knowledge-feedback-button';
    feedback.type = 'button';
    feedback.dataset.articleTitle = artigo.titulo;
    feedback.textContent = 'Sugerir melhoria (simulação)';
    cartao.append(categoria, titulo, descricao, passos, feedback);
    resultados.appendChild(cartao);
  });
}

impactoSolicitacao.addEventListener('change', atualizarPreviaTriagem);
urgenciaSolicitacao.addEventListener('change', atualizarPreviaTriagem);
categoriaSolicitacao.addEventListener('change', atualizarPreviaTriagem);

formularioSolicitacao.addEventListener('submit', (evento) => {
  evento.preventDefault();
  if (!formularioSolicitacao.reportValidity()) return;

  const prioridade = classificarPrioridade(
    impactoSolicitacao.value,
    urgenciaSolicitacao.value
  );
  const chamado = {
    id: `DEMO-${1004 + chamadosDemonstrativos.length - 3}`,
    titulo: tituloSolicitacao.value.trim(),
    categoria: categoriaSolicitacao.value,
    prioridade,
    responsavel: obterFila(categoriaSolicitacao.value),
    status: 'Aberto',
    historico: [
      `Recebido por ${canalSolicitacao.value} (simulação local)`,
      `Triagem sugeriu prioridade ${prioridade.toLocaleLowerCase('pt-BR')}`,
      `Descrição registrada somente nesta demonstração: ${descricaoSolicitacao.value.trim()}`,
    ],
  };
  chamadosDemonstrativos.unshift(chamado);
  renderizarFila();
  formularioSolicitacao.reset();
  atualizarPreviaTriagem();
  const retorno = document.getElementById('intake-feedback');
  retorno.textContent = `${chamado.id} foi incluído na fila demonstrativa. Nenhum chamado real foi enviado ou salvo.`;
  anunciar(`${chamado.id} foi adicionado à fila de demonstração.`);
});

filaEl.addEventListener('click', (evento) => {
  const botao = evento.target.closest('button[data-ticket-id]');
  if (!botao) return;
  const chamado = chamadosDemonstrativos.find(
    (item) => item.id === botao.dataset.ticketId
  );
  if (!chamado || chamado.status === 'Resolvido') {
    anunciar('O histórico desse exemplo já está exibido abaixo do chamado.');
    return;
  }

  const estadoAtual = estadosChamado.indexOf(chamado.status);
  const proximoEstado = estadosChamado[estadoAtual + 1];
  chamado.status = proximoEstado;
  chamado.historico.push(`Status alterado para ${proximoEstado} (simulação local)`);
  renderizarFila();
  anunciar(`Status de ${chamado.id} alterado para ${proximoEstado}.`);
});

document.getElementById('knowledge-query').addEventListener('input', (evento) => {
  renderizarArtigos(evento.target.value);
});

document.getElementById('knowledge-results').addEventListener('click', (evento) => {
  const botao = evento.target.closest('button[data-article-title]');
  if (!botao) return;
  const feedback = document.getElementById('knowledge-feedback');
  feedback.textContent = `Sugestão sobre “${botao.dataset.articleTitle}” registrada somente nesta demonstração. A revisão KCS ainda precisa de uma API e de um fluxo editorial.`;
  anunciar('Sugestão de melhoria demonstrativa; nenhum conteúdo foi salvo.');
});

document.getElementById('run-automation').addEventListener('click', () => {
  const regrasAtivas = [...document.querySelectorAll('.rule-item input:checked')].length;
  const prioridade = classificarPrioridade(
    impactoSolicitacao.value,
    urgenciaSolicitacao.value
  );
  const feedback = document.getElementById('automation-feedback');
  if (!regrasAtivas) {
    feedback.textContent = 'Ative ao menos uma regra para visualizar a sugestão demonstrativa.';
    return;
  }

  feedback.textContent = `Simulação: ${regrasAtivas} regra(s) avaliadas. Sugestão de ${obterFila(categoriaSolicitacao.value)} com prioridade ${prioridade.toLocaleLowerCase('pt-BR')}. Nenhum sistema externo foi acionado.`;
  anunciar('Regras demonstrativas avaliadas; nenhuma integração externa foi chamada.');
});

document.querySelectorAll('.catalog-item button[data-category]').forEach((botao) => {
  botao.addEventListener('click', () => {
    categoriaSolicitacao.value = botao.dataset.category;
    atualizarPreviaTriagem();
    document.getElementById('abrir-solicitacao').scrollIntoView({ block: 'start' });
    tituloSolicitacao.focus({ preventScroll: true });
    anunciar(`Serviço ${botao.dataset.category} selecionado no formulário demonstrativo.`);
  });
});

const mudancasDemonstrativas = [];
document.getElementById('change-form').addEventListener('submit', (evento) => {
  evento.preventDefault();
  const formulario = evento.currentTarget;
  if (!formulario.reportValidity()) return;

  const titulo = document.getElementById('change-title').value.trim();
  const risco = document.getElementById('change-risk').value;
  mudancasDemonstrativas.unshift({ titulo, risco, status: 'Aguardando avaliação (simulada)' });
  formulario.reset();

  const lista = document.getElementById('change-list');
  lista.replaceChildren();
  mudancasDemonstrativas.forEach((mudanca) => {
    const item = document.createElement('article');
    item.className = 'change-entry';
    const nome = document.createElement('strong');
    nome.textContent = mudanca.titulo;
    const estado = document.createElement('span');
    estado.textContent = `Impacto ${mudanca.risco} · ${mudanca.status}`;
    item.append(nome, estado);
    lista.appendChild(item);
  });
  document.getElementById('change-feedback').textContent =
    'Mudança adicionada apenas à demonstração. Nenhum processo de aprovação foi iniciado.';
  anunciar('Solicitação de mudança incluída no protótipo.');
});

atualizarPreviaTriagem();
renderizarFila();
renderizarArtigos();
}
