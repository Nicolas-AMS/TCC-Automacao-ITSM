const express = require('express');
const router = express.Router();
const agenteController = require('../controllers/agenteController');
const authMiddleware = require('../middleware/authMiddleware');

router.post('/parear', authMiddleware, agenteController.criarVinculo);
router.get('/dispositivos', authMiddleware, agenteController.listarDispositivos);
router.post('/vincular', agenteController.vincular);
router.get('/proxima', agenteController.autenticarAgente, agenteController.proximaColeta);
router.post('/coletas/:id', agenteController.autenticarAgente, agenteController.registrarColeta);

module.exports = router;
