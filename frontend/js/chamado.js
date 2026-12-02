if (exigirLogin()) {
  document.getElementById('form-chamado').addEventListener('submit', async (e) => {
    e.preventDefault();
    const titulo = document.getElementById('titulo').value;
    const descricao = document.getElementById('descricao').value;
    const botao = e.currentTarget.querySelector('button[type="submit"]');
    botao.disabled = true;

    try {
      const chamado = await api.post('/chamados', {
        titulo,
        resumo: descricao,
        categoria: 'Nao classificado',
        prioridade: 'Media',
      });
      sessionStorage.setItem('relatoInicial', JSON.stringify({
        titulo,
        descricao,
        chamadoId: chamado.id,
      }));
      window.location.href = 'diagnostico.html';
    } catch (erro) {
      alert(erro.message);
      botao.disabled = false;
    }
  });
}
