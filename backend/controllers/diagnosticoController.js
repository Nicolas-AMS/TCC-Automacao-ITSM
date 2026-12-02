const iaService = require('../services/iaService');
const diagnosticoService = require('../services/diagnosticoService');
const db = require('../database/connection');

module.exports = {
  // Conduz a conversa de diagnostico turno a turno com a IA
  async conversar(req, res, next) {
    try {
      const { titulo, descricao, historico, chamadoId } = req.body;
      if (!String(titulo || '').trim() || !String(descricao || '').trim()) {
        return res.status(400).json({ mensagem: 'Informe o título e a descrição do chamado.' });
      }
      let dadosTecnicos = null;
      let analiseHardware = null;
      let chamadoInterno = null;

      if (chamadoId !== undefined) {
        const numeroChamado = Number(chamadoId);
        if (!Number.isSafeInteger(numeroChamado) || numeroChamado <= 0) {
          return res.status(400).json({ mensagem: 'Identificador do chamado inválido.' });
        }

        const [chamados] = await db.query(
          `SELECT c.id
           FROM chamados c
           WHERE c.numero_usuario = ? AND c.usuario_id = ?
           LIMIT 1`,
          [numeroChamado, req.usuario.id]
        );
        if (!chamados[0]) {
          return res.status(404).json({ mensagem: 'Chamado não encontrado.' });
        }
        chamadoInterno = chamados[0].id;

        const [coletas] = await db.query(
          `SELECT cpu, ram, disco, rede, sistema, processos
           FROM dados_tecnicos
           WHERE chamado_id = ?
           ORDER BY coletado_em DESC
           LIMIT 1`,
          [chamadoInterno]
        );
        if (coletas[0]) {
          dadosTecnicos = coletas[0];
          analiseHardware = diagnosticoService.analisarHardware(dadosTecnicos);
        }
      }

      const respostaIA = await iaService.conversar({
        titulo,
        descricao,
        historico,
        dadosTecnicos,
        analiseHardware,
      });

      if (respostaIA.finalizado) {
        const diagnostico = await diagnosticoService.montarRelatorio({
          titulo,
          descricao,
          historico,
          respostaIA,
          dadosTecnicos,
          analiseHardware,
        });

        if (chamadoInterno) {
          let conexao;
          let transacaoIniciada = false;
          try {
            conexao = await db.getConnection();
            await conexao.beginTransaction();
            transacaoIniciada = true;

            await conexao.query(
              'UPDATE chamados SET categoria = ?, prioridade = ? WHERE id = ? AND usuario_id = ?',
              [diagnostico.categoria, diagnostico.prioridade, chamadoInterno, req.usuario.id]
            );
            await conexao.query(
              `INSERT INTO conversas_ia (chamado_id, autor, mensagem)
               VALUES (?, 'usuario', ?)`,
              [chamadoInterno, descricao]
            );
            for (const mensagem of Array.isArray(historico) ? historico : []) {
              await conexao.query(
                `INSERT INTO conversas_ia (chamado_id, autor, mensagem)
                 VALUES (?, ?, ?)`,
                [
                  chamadoInterno,
                  mensagem.autor === 'ia' ? 'ia' : 'usuario',
                  String(mensagem.texto || ''),
                ]
              );
            }
            await conexao.query(
              `INSERT INTO conversas_ia (chamado_id, autor, mensagem)
               VALUES (?, 'ia', ?)`,
              [chamadoInterno, respostaIA.mensagem]
            );
            await conexao.query(
              `INSERT INTO diagnosticos
                 (chamado_id, categoria, prioridade, possiveis_causas, possiveis_solucoes)
               VALUES (?, ?, ?, ?, ?)`,
              [
                chamadoInterno,
                diagnostico.categoria,
                diagnostico.prioridade,
                JSON.stringify(diagnostico.possiveisCausas),
                JSON.stringify(diagnostico.possiveisSolucoes),
              ]
            );
            await conexao.query(
              'INSERT INTO relatorios (chamado_id, conteudo) VALUES (?, ?)',
              [chamadoInterno, JSON.stringify(diagnostico)]
            );

            await conexao.commit();
            transacaoIniciada = false;
          } catch (err) {
            if (transacaoIniciada) {
              try {
                await conexao.rollback();
              } catch (erroRollback) {
                return next(erroRollback);
              }
            }
            throw err;
          } finally {
            if (conexao) conexao.release();
          }
        }

        return res.json({
          mensagem: respostaIA.mensagem,
          finalizado: true,
          diagnostico,
        });
      }

      res.json({ mensagem: respostaIA.mensagem, finalizado: false });
    } catch (err) {
      next(err);
    }
  },
};
