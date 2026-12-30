const rateLimit = require('express-rate-limit');

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20,
  skipSuccessfulRequests: true,
  message: { code: 429, message: 'Too many requests, please try again later' },
});

// Payment evidence/receipt files: auth('viewInvoices') already gates who can
// ask at all, but the files themselves are named with a timestamp + short
// random suffix — this limiter is the backstop against someone with a valid
// account scripting a brute-force guess of other invoices'/payments' file ids.
const fileDownloadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  message: { code: 429, message: 'Too many file requests, please try again later' },
});

module.exports = { authLimiter, fileDownloadLimiter };
