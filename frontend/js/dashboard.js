async function carregarResumo() {
  const resumo = document.getElementById('resumo');
  resumo.setAttribute('aria-busy', 'true');

  const carregando = document.createElement('p');
  carregando.className = 'dashboard-loading';
  carregando.textContent = 'Carregando seus chamados...';
  resumo.replaceChildren(carregando);

  try {
    const chamados = await api.get('/chamados');
    const abertos = chamados.filter(c => c.status !== 'Concluido').length;
    const total = chamados.length;

    const totalCard = criarCardResumo(total, 'Chamados totais');
    const abertosCard = criarCardResumo(abertos, 'Em andamento');
    resumo.replaceChildren(totalCard, abertosCard);
  } catch (err) {
    console.error('Erro ao carregar resumo:', err);
    const erro = document.createElement('div');
    erro.className = 'dashboard-load-error';
    erro.setAttribute('role', 'alert');
    erro.setAttribute('aria-live', 'assertive');

    const mensagem = document.createElement('p');
    mensagem.textContent = 'Não foi possível carregar seus chamados.';
    const tentarNovamente = document.createElement('button');
    tentarNovamente.className = 'dashboard-retry';
    tentarNovamente.type = 'button';
    tentarNovamente.textContent = 'Tentar novamente';
    tentarNovamente.addEventListener('click', carregarResumo);
    erro.append(mensagem, tentarNovamente);
    resumo.replaceChildren(erro);
  } finally {
    resumo.setAttribute('aria-busy', 'false');
  }
}

function criarCardResumo(valor, rotulo) {
  const card = document.createElement('article');
  card.className = 'card';
  const quantidade = document.createElement('h3');
  quantidade.textContent = String(valor);
  const descricao = document.createElement('p');
  descricao.textContent = rotulo;
  card.append(quantidade, descricao);
  return card;
}

if (exigirLogin()) carregarResumo();
