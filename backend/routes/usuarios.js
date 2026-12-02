const express = require('express');
const router = express.Router();
const usuarioController = require('../controllers/usuarioController');
const authMiddleware = require('../middleware/authMiddleware');

router.get('/me', authMiddleware, usuarioController.obterPerfil);
router.patch('/me', authMiddleware, usuarioController.atualizarPerfil);
router.get('/me/preferencias', authMiddleware, usuarioController.obterPreferencias);
router.patch('/me/preferencias', authMiddleware, usuarioController.atualizarPreferencias);
router.post('/me/senha', authMiddleware, usuarioController.alterarSenha);
router.get('/', authMiddleware, usuarioController.listar);
router.post('/', usuarioController.criar);

module.exports = router;
