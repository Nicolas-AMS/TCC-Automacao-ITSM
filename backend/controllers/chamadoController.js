const db = require('../database/connection');
const itsmService = require('../services/itsmService');

const statusValidos = ['Aberto', 'Em andamento', 'Concluido'];

module.exports = {
  async listar(req, res, next) {
    try {
      const [rows] = await db.query(
        `SELECT c.numero_usuario AS id, c.titulo, c.resumo, c.categoria, c.prioridade, c.status,
                c.ticket_externo_id, c.criado_em,
                coleta.status AS analiseHardwareStatus,
                coleta.mensagem_erro AS analiseHardwareErro
         FROM chamados c
         LEFT JOIN coletas_hardware coleta ON coleta.chamado_id = c.id
         WHERE c.usuario_id = ?
         ORDER BY c.criado_em DESC, c.numero_usuario DESC`,
        [req.usuario.id]
      );
      res.json(rows);
    } catch (err) {
      next(err);
    }
  },

  async buscarPorId(req, res, next) {
    try {
      const [rows] = await db.query(
        `SELECT numero_usuario AS id, titulo, resumo, categoria, prioridade, status,
                ticket_externo_id, criado_em
         FROM chamados
         WHERE numero_usuario = ? AND usuario_id = ?`,
        [req.params.id, req.usuario.id]
      );
      if (!rows[0]) return res.status(404).json({ mensagem: 'Chamado nao encontrado' });
      res.json(rows[0]);
    } catch (err) {
      next(err);
    }
  },

  async listarHistorico(req, res, next) {
    try {
      const chamadoId = Number(req.params.id);
      if (!Number.isSafeInteger(chamadoId) || chamadoId <= 0) {
        return res.status(400).json({ mensagem: 'Informe um chamado válido.' });
      }

      const [rows] = await db.query(
        `SELECT h.id, h.status_anterior AS statusAnterior,
                h.status_novo AS statusNovo, h.alterado_em AS alteradoEm,
                u.nome AS alteradoPor
         FROM chamados c
         LEFT JOIN historico_chamado h ON h.chamado_id = c.id
         LEFT JOIN usuarios u ON u.id = h.alterado_por
         WHERE c.numero_usuario = ? AND c.usuario_id = ?
         ORDER BY h.alterado_em ASC, h.id ASC`,
        [chamadoId, req.usuario.id]
      );

      if (rows.length === 0) {
        return res.status(404).json({ mensagem: 'Chamado nao encontrado' });
      }

      res.json(rows.filter((row) => row.id !== null));
    } catch (err) {
      next(err);
    }
  },

  async atualizarStatus(req, res, next) {
    const chamadoId = Number(req.params.id);
    const status = req.body?.status;

    if (!Number.isSafeInteger(chamadoId) || chamadoId <= 0) {
      return res.status(400).json({ mensagem: 'Informe um chamado válido.' });
    }
    if (!statusValidos.includes(status)) {
      return res.status(400).json({ mensagem: 'Selecione um status válido.' });
    }

    let conexao;
    let transacaoIniciada = false;
    try {
      conexao = await db.getConnection();
      await conexao.beginTransaction();
      transacaoIniciada = true;

      const [chamados] = await conexao.query(
        'SELECT id, numero_usuario, status FROM chamados WHERE numero_usuario = ? AND usuario_id = ? FOR UPDATE',
        [chamadoId, req.usuario.id]
      );
      if (!chamados[0]) {
        await conexao.rollback();
        transacaoIniciada = false;
        return res.status(404).json({ mensagem: 'Chamado nao encontrado' });
      }

      const statusAnterior = chamados[0].status;
      if (statusAnterior === status) {
        await conexao.rollback();
        transacaoIniciada = false;
        return res.status(409).json({ mensagem: 'O chamado já está nesse status.' });
      }

      await conexao.query('UPDATE chamados SET status = ? WHERE id = ?', [status, chamados[0].id]);
      await conexao.query(
        `INSERT INTO historico_chamado
           (chamado_id, alterado_por, status_anterior, status_novo)
         VALUES (?, ?, ?, ?)`,
        [chamados[0].id, req.usuario.id, statusAnterior, status]
      );
      await conexao.commit();
      transacaoIniciada = false;

      res.json({ id: chamadoId, status });
    } catch (err) {
      if (transacaoIniciada) {
        try {
          await conexao.rollback();
        } catch (erroRollback) {
          return next(erroRollback);
        }
      }
      next(err);
    } finally {
      if (conexao) conexao.release();
    }
  },

  async criar(req, res, next) {
    let conexao;
    let transacaoIniciada = false;
    try {
      const { titulo, resumo, categoria, prioridade } = req.body;

      conexao = await db.getConnection();
      await conexao.beginTransaction();
      transacaoIniciada = true;

      const [usuarios] = await conexao.query(
        'SELECT id FROM usuarios WHERE id = ? FOR UPDATE',
        [req.usuario.id]
      );
      if (!usuarios[0]) {
        await conexao.rollback();
        transacaoIniciada = false;
        return res.status(404).json({ mensagem: 'Usuário não encontrado.' });
      }

      const [numeracao] = await conexao.query(
        'SELECT COALESCE(MAX(numero_usuario), 0) + 1 AS proximo FROM chamados WHERE usuario_id = ?',
        [req.usuario.id]
      );
      const numeroUsuario = numeracao[0].proximo;
      const [resultado] = await conexao.query(
        `INSERT INTO chamados (usuario_id, numero_usuario, titulo, resumo, categoria, prioridade, status)
         VALUES (?, ?, ?, ?, ?, ?, 'Aberto')`,
        [req.usuario.id, numeroUsuario, titulo, resumo, categoria, prioridade]
      );
      await conexao.query(
        'INSERT INTO coletas_hardware (chamado_id, usuario_id) VALUES (?, ?)',
        [resultado.insertId, req.usuario.id]
      );
      await conexao.commit();
      transacaoIniciada = false;
      conexao.release();
      conexao = null;

      // Envia para a plataforma ITSM externa (se configurada)
      const ticketExterno = await itsmService.criarTicket({
        titulo, resumo, categoria, prioridade,
      });

      await db.query(
        'UPDATE chamados SET ticket_externo_id = ? WHERE id = ? AND usuario_id = ?',
        [ticketExterno.id, resultado.insertId, req.usuario.id]
      );

      res.status(201).json({ id: numeroUsuario, ticketExterno });
    } catch (err) {
      if (transacaoIniciada) {
        try {
          await conexao.rollback();
        } catch (erroRollback) {
          return next(erroRollback);
        }
      }
      next(err);
    } finally {
      if (conexao) conexao.release();
    }
  },
};
