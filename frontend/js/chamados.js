let tentativasAtualizacaoHardware = 0;
const maxTentativasAtualizacaoHardware = 60;

async function carregarChamados() {
  const tbody = document.querySelector('#tabela-chamados tbody');
  const termoBusca = new URLSearchParams(window.location.search)
    .get('q')
    ?.trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('pt-BR') || '';
  const termoNormalizado = termoBusca.replace(/[^a-z0-9]/g, '');
  const idioma = document.documentElement.lang === 'en' ? 'en' : 'pt-BR';
  try {
    const resposta = await api.get('/chamados');
    const chamados = termoNormalizado
      ? resposta.filter((chamado) =>
        [
          chamado.id,
          chamado.titulo,
          chamado.descricao,
          chamado.description,
          chamado.status,
          chamado.prioridade,
        ]
          .some((valor) => String(valor ?? '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLocaleLowerCase('pt-BR')
            .replace(/[^a-z0-9]/g, '')
            .includes(termoNormalizado))
      )
      : resposta;

    if (chamados.length === 0) {
      const linha = document.createElement('tr');
      const celula = document.createElement('td');
      celula.colSpan = 7;
      celula.className = 'ticket-empty';
      celula.textContent = termoNormalizado
        ? idioma === 'en'
          ? `No tickets found for "${termoBusca}".`
          : `Nenhum chamado encontrado para "${termoBusca}".`
        : 'Você ainda não tem chamados. Abra um novo para começar.';
      linha.appendChild(celula);
      tbody.replaceChildren(linha);
      return;
    }

    const linhas = chamados.map((chamado) => {
      const linha = document.createElement('tr');
      const valores = [
        chamado.id,
        chamado.titulo,
        chamado.status,
        chamado.prioridade,
        new Date(chamado.criado_em).toLocaleDateString(
          idioma === 'en' ? 'en-US' : 'pt-BR'
        ),
      ];

      let statusCell;
      valores.forEach((valor, indice) => {
        const celula = document.createElement('td');
        celula.textContent = valor ?? '';
        if (indice === 2) statusCell = celula;
        linha.appendChild(celula);
      });

      const celulaAnalise = document.createElement('td');
      const statusAnalise = chamado.analiseHardwareStatus || 'nao_solicitada';
      const rotulosAnalise = {
        pendente: 'Aguardando agente',
        coletando: 'Analisando...',
        concluida: 'Análise pronta',
        falhou: 'Falha na coleta',
        nao_solicitada: 'Não solicitada',
      };
      const textoAnalise = document.createElement('span');
      textoAnalise.textContent = rotulosAnalise[statusAnalise] || 'Status desconhecido';
      celulaAnalise.appendChild(textoAnalise);

      if (statusAnalise === 'falhou' && chamado.analiseHardwareErro) {
        textoAnalise.title = chamado.analiseHardwareErro;
      }

      if (statusAnalise === 'concluida') {
        const botaoAnalise = document.createElement('button');
        botaoAnalise.type = 'button';
        botaoAnalise.textContent = 'Ver análise';
        const detalhesAnalise = document.createElement('pre');
        detalhesAnalise.hidden = true;
        detalhesAnalise.className = 'hardware-analysis-details';
        botaoAnalise.addEventListener('click', async () => {
          if (!detalhesAnalise.hidden) {
            detalhesAnalise.hidden = true;
            botaoAnalise.textContent = 'Ver análise';
            return;
          }
          botaoAnalise.disabled = true;
          try {
            const dados = await api.get(
              `/chamados/${encodeURIComponent(chamado.id)}/coleta-hardware`
            );
            detalhesAnalise.textContent = JSON.stringify({
              cpu: dados.cpu,
              ram: dados.ram,
              disco: dados.disco,
              rede: dados.rede,
              sistema: dados.sistema,
              processos: dados.processos,
              analise: dados.analise,
              coletadoEm: dados.concluidoEm,
            }, null, 2);
            detalhesAnalise.hidden = false;
            botaoAnalise.textContent = 'Ocultar análise';
          } catch (erro) {
            feedback.textContent = erro.message;
          } finally {
            botaoAnalise.disabled = false;
          }
        });
        celulaAnalise.appendChild(botaoAnalise);
        celulaAnalise.appendChild(detalhesAnalise);
      }
      linha.appendChild(celulaAnalise);

      const celulaAcoes = document.createElement('td');
      celulaAcoes.className = 'ticket-actions';
      const statusSelect = document.createElement('select');
      statusSelect.setAttribute('aria-label', `Novo status do chamado #${chamado.id}`);
      ['Aberto', 'Em andamento', 'Concluido'].forEach((status) => {
        const opcao = document.createElement('option');
        opcao.value = status;
        opcao.textContent = status;
        opcao.selected = status === chamado.status;
        statusSelect.appendChild(opcao);
      });

      const botaoAtualizar = document.createElement('button');
      botaoAtualizar.type = 'button';
      botaoAtualizar.textContent = 'Atualizar status';
      botaoAtualizar.disabled = true;

      const botaoHistorico = document.createElement('button');
      botaoHistorico.type = 'button';
      botaoHistorico.textContent = 'Ver histórico';

      const feedback = document.createElement('p');
      feedback.className = 'ticket-feedback';
      feedback.setAttribute('role', 'status');
      feedback.setAttribute('aria-live', 'polite');

      let statusAtual = chamado.status;
      statusSelect.addEventListener('change', () => {
        botaoAtualizar.disabled = statusSelect.value === statusAtual;
      });
      botaoAtualizar.addEventListener('click', async () => {
        botaoAtualizar.disabled = true;
        statusSelect.disabled = true;
        feedback.textContent = '';
        try {
          const atualizado = await api.patch(
            `/chamados/${encodeURIComponent(chamado.id)}/status`,
            { status: statusSelect.value }
          );
          statusAtual = atualizado.status;
          statusCell.textContent = atualizado.status;
          statusSelect.value = atualizado.status;
          feedback.textContent = 'Status atualizado.';
        } catch (erro) {
          statusSelect.value = statusAtual;
          feedback.textContent = erro.message;
        } finally {
          statusSelect.disabled = false;
          botaoAtualizar.disabled = statusSelect.value === statusAtual;
        }
      });

      const historico = document.createElement('ul');
      historico.className = 'ticket-history';
      historico.hidden = true;
      botaoHistorico.addEventListener('click', async () => {
        if (!historico.hidden) {
          historico.hidden = true;
          botaoHistorico.textContent = 'Ver histórico';
          return;
        }

        if (historico.dataset.carregado !== 'true') {
          botaoHistorico.disabled = true;
          try {
            const eventos = await api.get(
              `/chamados/${encodeURIComponent(chamado.id)}/historico`
            );
            if (eventos.length === 0) {
              const item = document.createElement('li');
              item.textContent = 'Nenhuma alteração de status registrada.';
              historico.appendChild(item);
            } else {
              eventos.forEach((evento) => {
                const item = document.createElement('li');
                const data = new Date(evento.alteradoEm);
                const dataFormatada = Number.isNaN(data.getTime())
                  ? ''
                  : data.toLocaleString(idioma === 'en' ? 'en-US' : 'pt-BR');
                item.textContent = `${evento.statusAnterior || '—'} → ${evento.statusNovo} · ${evento.alteradoPor || 'Usuário'} · ${dataFormatada}`;
                historico.appendChild(item);
              });
            }
            historico.dataset.carregado = 'true';
          } catch (erro) {
            feedback.textContent = erro.message;
            return;
          } finally {
            botaoHistorico.disabled = false;
          }
        }

        historico.hidden = false;
        botaoHistorico.textContent = 'Ocultar histórico';
      });

      celulaAcoes.append(statusSelect, botaoAtualizar, botaoHistorico, feedback, historico);
      linha.appendChild(celulaAcoes);
      return linha;
    });
    tbody.replaceChildren(...linhas);
    if (
      chamados.some((chamado) => ['pendente', 'coletando'].includes(chamado.analiseHardwareStatus))
      && tentativasAtualizacaoHardware < maxTentativasAtualizacaoHardware
    ) {
      tentativasAtualizacaoHardware += 1;
      window.setTimeout(carregarChamados, 5000);
    }
  } catch (err) {
    console.error('Erro ao carregar chamados:', err);
    const linha = document.createElement('tr');
    const celula = document.createElement('td');
    celula.colSpan = 7;
    celula.className = 'ticket-empty';
    celula.textContent = 'Não foi possível carregar os chamados. Tente novamente em instantes.';
    linha.appendChild(celula);
    tbody.replaceChildren(linha);
  }
}
if (exigirLogin()) carregarChamados();
