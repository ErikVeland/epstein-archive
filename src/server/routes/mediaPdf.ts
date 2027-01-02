import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import { validate } from '../middleware/validate.js';
import { z } from 'zod';
import { mediaStreamLimiter } from '../middleware/rateLimit.js';
import { findFirstExistingPath } from '../utils/pathResolver.js';

const DATA_ROOT = path.resolve(process.cwd(), 'data');

const router = Router();

const pdfQuerySchema = z.object({
  query: z.object({
    filePath: z.string().min(1),
    download: z.enum(['1', 'true']).optional(),
  }),
});

router.get('/pdf', mediaStreamLimiter, validate(pdfQuerySchema), async (req, res, next) => {
  try {
    const rawPath = req.query.filePath as string;
    const resolvedPath = findFirstExistingPath([rawPath]);
    if (!resolvedPath) return res.status(404).json({ error: 'PDF file not found on disk' });
    let canonical: string;
    try {
      canonical = fs.realpathSync(resolvedPath);
    } catch {
      return res.status(403).json({ error: 'Access denied' });
    }
    const dataRoot = path.resolve(DATA_ROOT);
    const normalizedRoot = dataRoot.endsWith(path.sep) ? dataRoot : `${dataRoot}${path.sep}`;
    if (canonical !== dataRoot && !canonical.startsWith(normalizedRoot)) {
      return res.status(403).json({ error: 'Access denied' });
    }
    // Defend the legacy path-based PDF endpoint as well as document-ID routes.
    // These privately retained derivative assets are no longer public delivery objects.
    const privateReadingCopies = path.resolve(dataRoot, 'reading-copies') + path.sep;
    if (
      canonical.startsWith(privateReadingCopies) ||
      path.resolve(rawPath).startsWith(privateReadingCopies)
    ) {
      return res
        .status(410)
        .setHeader('Cache-Control', 'no-store')
        .json({ error: 'The requested archival asset is not publicly available.' });
    }
    res.type('application/pdf');
    if (req.query.download) {
      const filename = path.basename(canonical).replace(/["\r\n]/g, '') || 'document.pdf';
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    }
    return res.sendFile(canonical, { dotfiles: 'allow' });
  } catch (error) {
    next(error);
  }
});

export default router;
