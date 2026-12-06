import { Router } from 'express';
import { optionalAuth } from '../middleware/auth.js';
import { generateCopilotReply } from '../services/aiAssistantService.js';

const router = Router();

/**
 * POST /api/ai-assistant/chat
 * 🪙 Cashi AI — Trợ lý Săn Hoàn Tiền & Mua Sắm Thông Minh CashZone.vn
 */
router.post('/chat', optionalAuth, async (req, res) => {
  try {
    const { message, history, pageUrl } = req.body || {};
    const result = await generateCopilotReply({
      message: String(message || '').slice(0, 1000),
      history: Array.isArray(history) ? history.slice(-8) : [],
      user: req.user || null,
      pageUrl: String(pageUrl || '').slice(0, 300),
    });

    res.json({
      success: true,
      ...result,
    });
  } catch (err) {
    console.error('[Cashi AI Error]', err.message);
    res.status(500).json({
      error: 'Trợ lý Cashi AI đang xử lý dữ liệu, vui lòng thử lại sau giây lát.',
    });
  }
});

export default router;
