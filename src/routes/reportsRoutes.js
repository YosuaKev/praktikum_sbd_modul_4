import express from 'express';
import { ReportsController } from '../controllers/reportsController.js';

const router = express.Router();

router.get('/stats', ReportsController.stats);

export default router;
