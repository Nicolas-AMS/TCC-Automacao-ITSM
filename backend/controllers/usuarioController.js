const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const db = require('../database/connection');

const emailValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

module.exports = {
  async login(req, res, next) {
    try {
      const email = String(req.body?.email || '').trim();
      const senha = String(req.body?.senha || '');

      if (!email || !senha) {
        return res.status(400).json({ mensagem: 'E-mail e senha são obrigatórios' });
      }

      const [rows] = await db.query('SELECT * FROM usuarios WHERE email = ?', [email]);
      const usuario = rows[0];

      if (!usuario || !(await bcrypt.compare(senha, usuario.senha_hash))) {
        return res.status(401).json({ mensagem: 'E-mail ou senha invalidos' });
      }

      const token = jwt.sign(
        { id: usuario.id, nome: usuario.nome },
        process.env.JWT_SECRET,
        { expiresIn: '8h' }
      );

      return res.json({ token });
    } catch (err) {
      return next(err);
    }
  },

  async criar(req, res, next) {
    try {
      const nome = String(req.body?.nome || '').trim();
      const email = String(req.body?.email || '').trim();
      const senha = String(req.body?.senha || '');
      const confirmarSenha = String(req.body?.confirmarSenha || '');

      if (!nome || !email || !senha) {
        return res.status(400).json({ mensagem: 'Todos os campos são obrigatórios' });
      }

      if (senha !== confirmarSenha) {
        return res.status(400).json({ mensagem: 'As senhas não conferem.' });
      }

      const senhaHash = await bcrypt.hash(senha, 10);
      const [resultado] = await db.query(
        'INSERT INTO usuarios (nome, email, senha_hash) VALUES (?, ?, ?)',
        [nome, email, senhaHash]
      );

      return res.status(201).json({ id: resultado.insertId, nome, email });
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY') {
        return res.status(400).json({ mensagem: 'Este e-mail já está cadastrado.' });
      }

      return next(err);
    }
  },

  async listar(req, res, next) {
    try {
      const [rows] = await db.query('SELECT id, nome, email, criado_em FROM usuarios');
      return res.json(rows);
    } catch (err) {
      return next(err);
    }
  },

  async obterPerfil(req, res, next) {
    try {
      const [rows] = await db.query(
        'SELECT id, nome, email FROM usuarios WHERE id = ?',
        [req.usuario.id]
      );
      if (!rows[0]) return res.status(404).json({ mensagem: 'Usuário não encontrado.' });

      return res.json(rows[0]);
    } catch (err) {
      return next(err);
    }
  },

  async obterPreferencias(req, res, next) {
    try {
      const [rows] = await db.query(
        'SELECT preferencia_tema AS tema FROM usuarios WHERE id = ?',
        [req.usuario.id]
      );
      if (!rows[0]) return res.status(404).json({ mensagem: 'Usuário não encontrado.' });

      return res.json(rows[0]);
    } catch (err) {
      return next(err);
    }
  },

  async atualizarPreferencias(req, res, next) {
    try {
      const tema = String(req.body?.tema || '');

      if (!['claro', 'escuro'].includes(tema)) {
        return res.status(400).json({ mensagem: 'Selecione um tema válido.' });
      }

      const [usuarios] = await db.query(
        'SELECT id FROM usuarios WHERE id = ?',
        [req.usuario.id]
      );
      if (!usuarios[0]) return res.status(404).json({ mensagem: 'Usuário não encontrado.' });

      await db.query(
        'UPDATE usuarios SET preferencia_idioma = ?, preferencia_tema = ? WHERE id = ?',
        ['pt-BR', tema, req.usuario.id]
      );

      return res.json({ tema });
    } catch (err) {
      return next(err);
    }
  },

  async atualizarPerfil(req, res, next) {
    try {
      const nome = String(req.body?.nome || '').trim();
      const email = String(req.body?.email || '').trim();

      if (!nome || !email) {
        return res.status(400).json({ mensagem: 'Nome e e-mail são obrigatórios.' });
      }
      if (nome.length > 150 || email.length > 150 || !emailValido.test(email)) {
        return res.status(400).json({ mensagem: 'Informe um nome e um e-mail válidos.' });
      }

      const [usuarios] = await db.query(
        'SELECT id FROM usuarios WHERE id = ?',
        [req.usuario.id]
      );
      if (!usuarios[0]) return res.status(404).json({ mensagem: 'Usuário não encontrado.' });

      await db.query(
        'UPDATE usuarios SET nome = ?, email = ? WHERE id = ?',
        [nome, email, req.usuario.id]
      );

      const token = jwt.sign(
        { id: req.usuario.id, nome },
        process.env.JWT_SECRET,
        { expiresIn: '8h' }
      );

      return res.json({ id: req.usuario.id, nome, email, token });
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({ mensagem: 'Este e-mail já está cadastrado.' });
      }
      return next(err);
    }
  },

  async alterarSenha(req, res, next) {
    try {
      const senhaAtual = String(req.body?.senhaAtual || '');
      const novaSenha = String(req.body?.novaSenha || '');
      const confirmarSenha = String(req.body?.confirmarSenha || '');

      if (!senhaAtual || !novaSenha || !confirmarSenha) {
        return res.status(400).json({ mensagem: 'Preencha todos os campos de senha.' });
      }
      if (novaSenha.length < 8) {
        return res.status(400).json({ mensagem: 'A nova senha deve ter pelo menos 8 caracteres.' });
      }
      if (Buffer.byteLength(novaSenha, 'utf8') > 72) {
        return res.status(400).json({ mensagem: 'A nova senha não pode exceder 72 bytes.' });
      }
      if (novaSenha !== confirmarSenha) {
        return res.status(400).json({ mensagem: 'A confirmação da nova senha não confere.' });
      }
      if (senhaAtual === novaSenha) {
        return res.status(400).json({ mensagem: 'A nova senha deve ser diferente da senha atual.' });
      }

      const [rows] = await db.query(
        'SELECT senha_hash FROM usuarios WHERE id = ?',
        [req.usuario.id]
      );
      const usuario = rows[0];
      if (!usuario) return res.status(404).json({ mensagem: 'Usuário não encontrado.' });

      if (!(await bcrypt.compare(senhaAtual, usuario.senha_hash))) {
        return res.status(400).json({ mensagem: 'A senha atual está incorreta.' });
      }

      const senhaHash = await bcrypt.hash(novaSenha, 10);
      await db.query(
        'UPDATE usuarios SET senha_hash = ? WHERE id = ?',
        [senhaHash, req.usuario.id]
      );

      return res.json({ mensagem: 'Senha alterada com sucesso.' });
    } catch (err) {
      return next(err);
    }
  },
};
