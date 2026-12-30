const crypto = require('crypto');
const httpStatus = require('http-status');

// Constant-time: a naive `provided !== secret` returns on the first differing
// byte, so response timing leaks how many leading characters an attacker got
// right — a remote, char-by-char way to brute-force the secret.
const safeEqual = (a, b) => {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
};

const erpSecret = (req, res, next) => {
  const secret = process.env.ERP_SECRET;

  if (!secret) {
    return res.status(httpStatus.INTERNAL_SERVER_ERROR).json({
      status:  false,
      message: 'ERP_SECRET not configured on this server',
    });
  }

  const provided = req.headers['x-erp-secret'];

  if (!provided || !safeEqual(provided, secret)) {
    return res.status(httpStatus.UNAUTHORIZED).json({
      status:  false,
      message: 'Unauthorized',
    });
  }

  next();
};

module.exports = erpSecret;
