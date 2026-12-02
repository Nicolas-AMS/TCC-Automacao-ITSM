const { createHash, randomBytes } = require('node:crypto');
const db = require('../database/connection');
const diagnosticoService = require('../services/diagnosticoService');

const camposTecnicos = ['cpu', 'ram', 'disco', 'rede', 'sistema', 'processos'];

function hash(valor) {
  return createHash('sha256').update(valor).digest('hex');
}

function obterToken(req) {
  const cabecalho = req.headers.authorization || '';
  const correspondencia = cabecalho.match(/^Bearer ([a-f0-9]{64})$/i);
  return correspondencia?.[1];
}

function objetoValido(valor) {
  return valor !== null && typeof valor === 'object' && !Array.isArray(valor);
}

function dadosTecnicosValidos(dados) {
  return camposTecnicos.every((campo) => (
    campo === 'processos'
      ? Array.isArray(dados?.[campo])
      : objetoValido(dados?.[campo])
  ));
}

module.exports = {
  async criarVinculo(req, res, next) {
    try {
      const codigo = randomBytes(32).toString('hex');
      await db.query(
        `INSERT INTO agente_vinculos (codigo_hash, usuario_id, expira_em)
         VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 10 MINUTE))`,
        [hash(codigo), req.usuario.id]
      );
      return res.status(201).json({ codigo, expiraEmMinutos: 10 });
    } catch (err) {
      return next(err);
    }
  },

  async vincular(req, res, next) {
    const codigo = String(req.body?.codigo || '');
    const nome = String(req.body?.nome || '').trim();
    if (!/^[a-f0-9]{64}$/i.test(codigo) || !nome || nome.length > 150) {
      return res.status(400).json({ mensagem: 'Código de vínculo ou nome do dispositivo inválido.' });
    }

    let conexao;
    let transacaoIniciada = false;
    try {
      conexao = await db.getConnection();
      await conexao.beginTransaction();
      transacaoIniciada = true;

      const [vinculos] = await conexao.query(
        `SELECT usuario_id FROM agente_vinculos
         WHERE codigo_hash = ? AND usado_em IS NULL AND expira_em > NOW()
         FOR UPDATE`,
        [hash(codigo)]
      );
      if (!vinculos[0]) {
        await conexao.rollback();
        transacaoIniciada = false;
        return res.status(400).json({ mensagem: 'Código expirado ou já utilizado. Gere um novo nas configurações.' });
      }

      const token = randomBytes(32).toString('hex');
      const [resultado] = await conexao.query(
        'INSERT INTO agentes_dispositivos (usuario_id, nome, token_hash) VALUES (?, ?, ?)',
        [vinculos[0].usuario_id, nome, hash(token)]
      );
      await conexao.query(
        'UPDATE agente_vinculos SET usado_em = NOW() WHERE codigo_hash = ?',
        [hash(codigo)]
      );
      await conexao.commit();
      transacaoIniciada = false;

      return res.status(201).json({ token, agenteId: resultado.insertId });
    } catch (err) {
      if (transacaoIniciada) {
        try {
          await conexao.rollback();
        } catch (erroRollback) {
          return next(erroRollback);
        }
      }
      return next(err);
    } finally {
      if (conexao) conexao.release();
    }
  },

  async listarDispositivos(req, res, next) {
    try {
      const [dispositivos] = await db.query(
        `SELECT id, nome, criado_em AS criadoEm, ultimo_acesso AS ultimoAcesso
         FROM agentes_dispositivos WHERE usuario_id = ? ORDER BY criado_em DESC`,
        [req.usuario.id]
      );
      return res.json(dispositivos);
    } catch (err) {
      return next(err);
    }
  },

  async autenticarAgente(req, res, next) {
    const token = obterToken(req);
    if (!token) return res.status(401).json({ mensagem: 'Token do agente não informado ou inválido.' });

    try {
      const [dispositivos] = await db.query(
        'SELECT id, usuario_id FROM agentes_dispositivos WHERE token_hash = ?',
        [hash(token)]
      );
      if (!dispositivos[0]) return res.status(401).json({ mensagem: 'Token do agente inválido.' });

      req.agente = dispositivos[0];
      return next();
    } catch (err) {
      return next(err);
    }
  },

  async proximaColeta(req, res, next) {
    let conexao;
    let transacaoIniciada = false;
    try {
      conexao = await db.getConnection();
      await conexao.beginTransaction();
      transacaoIniciada = true;

      await conexao.query(
        `UPDATE coletas_hardware
         SET status = 'pendente', agente_id = NULL, iniciado_em = NULL
         WHERE usuario_id = ? AND status = 'coletando'
           AND iniciado_em < DATE_SUB(NOW(), INTERVAL 2 MINUTE)`,
        [req.agente.usuario_id]
      );

      const [tarefas] = await conexao.query(
        `SELECT coleta.id, c.numero_usuario AS chamadoId, c.titulo, c.resumo
         FROM coletas_hardware coleta
         JOIN chamados c ON c.id = coleta.chamado_id
         WHERE coleta.usuario_id = ? AND coleta.status = 'pendente'
         ORDER BY coleta.solicitado_em ASC, coleta.id ASC
         LIMIT 1 FOR UPDATE SKIP LOCKED`,
        [req.agente.usuario_id]
      );
      await conexao.query(
        'UPDATE agentes_dispositivos SET ultimo_acesso = NOW() WHERE id = ?',
        [req.agente.id]
      );

      if (!tarefas[0]) {
        await conexao.commit();
        transacaoIniciada = false;
        return res.status(204).end();
      }

      await conexao.query(
        `UPDATE coletas_hardware
         SET status = 'coletando', agente_id = ?, iniciado_em = NOW(), tentativas = tentativas + 1
         WHERE id = ?`,
        [req.agente.id, tarefas[0].id]
      );
      await conexao.commit();
      transacaoIniciada = false;
      return res.json(tarefas[0]);
    } catch (err) {
      if (transacaoIniciada) {
        try {
          await conexao.rollback();
        } catch (erroRollback) {
          return next(erroRollback);
        }
      }
      return next(err);
    } finally {
      if (conexao) conexao.release();
    }
  },

  async registrarColeta(req, res, next) {
    const coletaId = Number(req.params.id);
    const erro = String(req.body?.erro || '').trim();
    if (!Number.isSafeInteger(coletaId) || coletaId <= 0) {
      return res.status(400).json({ mensagem: 'Identificador de coleta inválido.' });
    }
    if (!erro && !dadosTecnicosValidos(req.body)) {
      return res.status(400).json({ mensagem: 'Envie os dados de todos os componentes coletados.' });
    }

    let conexao;
    let transacaoIniciada = false;
    try {
      conexao = await db.getConnection();
      await conexao.beginTransaction();
      transacaoIniciada = true;
      const [coletas] = await conexao.query(
        `SELECT chamado_id, status FROM coletas_hardware
         WHERE id = ? AND usuario_id = ? AND agente_id = ? FOR UPDATE`,
        [coletaId, req.agente.usuario_id, req.agente.id]
      );
      if (!coletas[0]) {
        await conexao.rollback();
        transacaoIniciada = false;
        return res.status(404).json({ mensagem: 'Coleta não encontrada para este agente.' });
      }
      if (coletas[0].status !== 'coletando') {
        await conexao.rollback();
        transacaoIniciada = false;
        return res.status(409).json({ mensagem: 'Esta coleta não está mais em andamento.' });
      }

      if (erro) {
        await conexao.query(
          `UPDATE coletas_hardware SET status = 'falhou', mensagem_erro = ?, concluido_em = NOW()
           WHERE id = ?`,
          [erro.slice(0, 500), coletaId]
        );
      } else {
        await conexao.query(
          `INSERT INTO dados_tecnicos (chamado_id, cpu, ram, disco, rede, sistema, processos)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            coletas[0].chamado_id,
            ...camposTecnicos.map((campo) => JSON.stringify(req.body[campo])),
          ]
        );
        await conexao.query(
          `UPDATE coletas_hardware
           SET status = 'concluida', mensagem_erro = NULL, concluido_em = NOW()
           WHERE id = ?`,
          [coletaId]
        );
      }

      await conexao.commit();
      transacaoIniciada = false;
      return res.json({ mensagem: erro ? 'A coleta falhou.' : 'Análise de hardware registrada.' });
    } catch (err) {
      if (transacaoIniciada) {
        try {
          await conexao.rollback();
        } catch (erroRollback) {
          return next(erroRollback);
        }
      }
      return next(err);
    } finally {
      if (conexao) conexao.release();
    }
  },

  async obterColeta(req, res, next) {
    const numeroChamado = Number(req.params.id);
    if (!Number.isSafeInteger(numeroChamado) || numeroChamado <= 0) {
      return res.status(400).json({ mensagem: 'Informe um chamado válido.' });
    }

    try {
      const [coletas] = await db.query(
        `SELECT coleta.status, coleta.solicitado_em AS solicitadoEm,
                coleta.concluido_em AS concluidoEm, coleta.mensagem_erro AS mensagemErro,
                dados.cpu, dados.ram, dados.disco, dados.rede, dados.sistema, dados.processos
         FROM chamados c
         LEFT JOIN coletas_hardware coleta ON coleta.chamado_id = c.id
         LEFT JOIN dados_tecnicos dados ON dados.chamado_id = c.id
         WHERE c.numero_usuario = ? AND c.usuario_id = ?
         ORDER BY dados.coletado_em DESC
         LIMIT 1`,
        [numeroChamado, req.usuario.id]
      );
      if (!coletas[0]) return res.status(404).json({ mensagem: 'Chamado não encontrado.' });
      const coleta = coletas[0];
      if (coleta.status === 'concluida') {
        coleta.analise = diagnosticoService.analisarHardware(coleta);
      }
      return res.json(coleta);
    } catch (err) {
      return next(err);
    }
  },
};
