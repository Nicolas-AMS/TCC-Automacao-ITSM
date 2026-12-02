const formPerfil = document.getElementById('form-perfil');
const formSenha = document.getElementById('form-senha');
const nomePerfil = document.getElementById('nome');
const emailPerfil = document.getElementById('email');
const mensagemPerfil = document.getElementById('mensagem-perfil');
const salvarPerfil = document.getElementById('salvar-perfil');
const descartarPerfil = document.getElementById('descartar-perfil');
const listaAgentes = document.getElementById('agentes-vinculados');
const gerarCodigoAgente = document.getElementById('gerar-codigo-agente');
const baixarAgente = document.getElementById('baixar-agente');
const mensagemAgente = document.getElementById('mensagem-agente');
const instrucoesVinculoAgente = document.getElementById('instrucao-vinculo-agente');
const comandoVinculoAgente = document.getElementById('comando-vinculo-agente');
let perfilOriginal = null;


function exibirMensagemPerfil(texto, estado) {
  mensagemPerfil.textContent = texto;
  mensagemPerfil.dataset.state = estado;
}

function atualizarEstadoFormulario() {
  const alterado = perfilOriginal !== null && (
    nomePerfil.value.trim() !== perfilOriginal.nome
    || emailPerfil.value.trim() !== perfilOriginal.email
  );
  salvarPerfil.disabled = !alterado;
  descartarPerfil.hidden = !alterado;
}

async function carregarPerfil() {
  try {
    const usuario = await api.get('/usuarios/me');
    nomePerfil.value = usuario.nome;
    emailPerfil.value = usuario.email;
    perfilOriginal = { nome: usuario.nome, email: usuario.email };
    nomePerfil.disabled = false;
    emailPerfil.disabled = false;
    formPerfil.setAttribute('aria-busy', 'false');
  } catch (erro) {
    exibirMensagemPerfil(erro.message, 'error');
    formPerfil.setAttribute('aria-busy', 'false');
  }
}

nomePerfil.addEventListener('input', atualizarEstadoFormulario);
emailPerfil.addEventListener('input', atualizarEstadoFormulario);

formPerfil.addEventListener('reset', (evento) => {
  evento.preventDefault();
  if (!perfilOriginal) return;

  nomePerfil.value = perfilOriginal.nome;
  emailPerfil.value = perfilOriginal.email;
  atualizarEstadoFormulario();
  exibirMensagemPerfil('', '');
});

formPerfil.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  if (!formPerfil.reportValidity() || salvarPerfil.disabled) return;

  exibirMensagemPerfil('', '');
  salvarPerfil.disabled = true;
  descartarPerfil.hidden = true;
  salvarPerfil.textContent = 'Salvando...';
  formPerfil.setAttribute('aria-busy', 'true');

  try {
    const usuario = await api.patch('/usuarios/me', {
      nome: nomePerfil.value.trim(),
      email: emailPerfil.value.trim(),
    });
    localStorage.setItem('token', usuario.token);
    document.querySelectorAll('.authenticated-avatar, .sidebar-profile-menu-avatar')
      .forEach((avatar) => {
        avatar.textContent = usuario.nome.charAt(0).toLocaleUpperCase('pt-BR');
      });
    document.querySelectorAll('.authenticated-profile-label')
      .forEach((rotulo) => {
        rotulo.textContent = usuario.nome;
      });
    nomePerfil.value = usuario.nome;
    emailPerfil.value = usuario.email;
    perfilOriginal = { nome: usuario.nome, email: usuario.email };
    exibirMensagemPerfil('Seus dados foram atualizados.', 'success');
  } catch (erro) {
    exibirMensagemPerfil(erro.message, 'error');
  } finally {
    salvarPerfil.textContent = 'Salvar alterações';
    formPerfil.setAttribute('aria-busy', 'false');
    atualizarEstadoFormulario();
  }
});

async function verificarInstaladorDisponivel() {
  try {
    const resposta = await fetch(baixarAgente.href, { method: 'HEAD' });
    if (!resposta.ok) throw new Error('Instalador não publicado');
    baixarAgente.hidden = false;
  } catch (erro) {
    baixarAgente.hidden = true;
    mensagemAgente.dataset.state = 'error';
    mensagemAgente.textContent =
      'O instalador Windows ainda não foi gerado nesta versão. Execute o processo de build no Windows antes de disponibilizar a análise automática.';
  }
}

async function carregarAgentesVinculados() {
  try {
    const agentes = await api.get('/agente/dispositivos');
    listaAgentes.replaceChildren();
    if (!agentes.length) {
      const item = document.createElement('li');
      item.textContent = 'Nenhum computador vinculado.';
      listaAgentes.appendChild(item);
      return;
    }

    agentes.forEach((agente) => {
      const item = document.createElement('li');
      const ultimaConexao = agente.ultimoAcesso
        ? new Date(agente.ultimoAcesso).toLocaleString()
        : 'Ainda não conectado';
      item.textContent = `${agente.nome} — último contato: ${ultimaConexao}`;
      listaAgentes.appendChild(item);
    });
  } catch (erro) {
    listaAgentes.textContent = '';
    mensagemAgente.dataset.state = 'error';
    mensagemAgente.textContent = erro.message;
  }
}

gerarCodigoAgente.addEventListener('click', async () => {
  gerarCodigoAgente.disabled = true;
  mensagemAgente.textContent = '';
  instrucoesVinculoAgente.hidden = true;
  try {
    const vinculo = await api.post('/agente/parear', {});
    comandoVinculoAgente.textContent =
      `${vinculo.codigo}\n\nAlternativa para desenvolvimento: python agente\\monitor.py --vincular ${vinculo.codigo} --backend ${window.location.origin}/api`;
    instrucoesVinculoAgente.hidden = false;
    mensagemAgente.dataset.state = 'success';
    mensagemAgente.textContent = `Código gerado. Ele expira em ${vinculo.expiraEmMinutos} minutos e pode ser usado uma única vez.`;
  } catch (erro) {
    mensagemAgente.dataset.state = 'error';
    mensagemAgente.textContent = erro.message;
  } finally {
    gerarCodigoAgente.disabled = false;
  }
});

if (exigirLogin()) {
  carregarPerfil();
  carregarAgentesVinculados();
  verificarInstaladorDisponivel();
}

formSenha.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  if (!formSenha.reportValidity()) return;

  const senhaAtual = document.getElementById('senha-atual');
  const novaSenha = document.getElementById('nova-senha');
  const confirmarSenha = document.getElementById('confirmar-senha');
  const botaoSalvarSenha = document.getElementById('salvar-senha');
  const mensagemSenha = document.getElementById('mensagem-senha');
  mensagemSenha.textContent = '';
  mensagemSenha.dataset.state = '';
  botaoSalvarSenha.disabled = true;
  botaoSalvarSenha.textContent = 'Alterando...';
  formSenha.setAttribute('aria-busy', 'true');

  try {
    const resposta = await api.post('/usuarios/me/senha', {
      senhaAtual: senhaAtual.value,
      novaSenha: novaSenha.value,
      confirmarSenha: confirmarSenha.value,
    });
    formSenha.reset();
    mensagemSenha.textContent = resposta.mensagem;
    mensagemSenha.dataset.state = 'success';
  } catch (erro) {
    mensagemSenha.textContent = erro.message;
    mensagemSenha.dataset.state = 'error';
  } finally {
    botaoSalvarSenha.disabled = false;
    botaoSalvarSenha.textContent = 'Alterar senha';
    formSenha.setAttribute('aria-busy', 'false');
  }
});
