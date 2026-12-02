const express = require('express');
const router = express.Router();
const chamadoController = require('../controllers/chamadoController');
const agenteController = require('../controllers/agenteController');
const authMiddleware = require('../middleware/authMiddleware');

router.get('/', authMiddleware, chamadoController.listar);
router.get('/:id/historico', authMiddleware, chamadoController.listarHistorico);
router.get('/:id/coleta-hardware', authMiddleware, agenteController.obterColeta);
router.patch('/:id/status', authMiddleware, chamadoController.atualizarStatus);
router.get('/:id', authMiddleware, chamadoController.buscarPorId);
router.post('/', authMiddleware, chamadoController.criar);

module.exports = router;
