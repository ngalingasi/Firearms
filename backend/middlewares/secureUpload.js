/**
 * secureUpload.js
 *
 * An extension string on its own proves nothing — it's whatever the uploader's
 * browser sent, and can be renamed. Every upload here is checked twice:
 *   1. the extension is on the allow-list (pdf/jpg/jpeg/png), AND
 *   2. the file's own first bytes actually match that type.
 * Both must pass before anything touches disk. Stored filenames get a random
 * suffix too, so they can't be guessed/enumerated from a timestamp alone.
 */

'use strict';

const multer = require('multer');
const path   = require('path');
const fs     = require('fs');
const crypto = require('crypto');
const httpStatus = require('http-status');
const ApiError = require('../utils/ApiError');

const MAGIC = {
  '.pdf':  (b) => b.subarray(0, 1024).includes('%PDF-'),
  '.jpg':  (b) => b.length > 2 && b[0] === 0xFF && b[1] === 0xD8 && b[2] === 0xFF,
  '.jpeg': (b) => b.length > 2 && b[0] === 0xFF && b[1] === 0xD8 && b[2] === 0xFF,
  '.png':  (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A])),
};

/**
 * secureUpload({ dir, prefix, maxMB })
 *   dir    folder to save into (created if missing)
 *   prefix start of the stored filename
 *   maxMB  size limit per file (default 10)
 * Returns { single(fieldName) } — an array of middlewares for that route,
 * same shape as multer's own .single(), so req.file.path/filename work as before.
 */
const secureUpload = ({ dir, prefix = 'f', maxMB = 10 }) => {
  const mult = multer({
    storage: multer.memoryStorage(),
    limits:  { fileSize: maxMB * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase();
      if (!MAGIC[ext]) return cb(new ApiError(httpStatus.BAD_REQUEST, 'Only PDF, JPG and PNG files are allowed'));
      cb(null, true);
    },
  });

  const verifyAndWrite = (req, res, next) => {
    if (!req.file) return next();
    const ext = path.extname(req.file.originalname || '').toLowerCase();
    const looksReal = MAGIC[ext] && MAGIC[ext](req.file.buffer);
    if (!looksReal) {
      return res.status(400).json({ status: false, message: `File content does not match a ${ext || 'known'} file.` });
    }
    fs.mkdirSync(dir, { recursive: true });
    const filename = `${prefix}_${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`;
    const filePath = path.join(dir, filename);
    fs.writeFileSync(filePath, req.file.buffer);
    req.file.path = filePath;
    req.file.filename = filename;
    req.file.destination = dir;
    next();
  };

  return { single: (field) => [mult.single(field), verifyAndWrite] };
};

module.exports = secureUpload;
