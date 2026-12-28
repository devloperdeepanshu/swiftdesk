const mongoose = require('mongoose');
const dns = require('dns').promises;

const COMMON_EMAIL_DOMAIN_TYPOS = {
  'gmai.com': 'gmail.com',
  'gmial.com': 'gmail.com',
  'gmal.com': 'gmail.com',
  'gmali.com': 'gmail.com',
  'gmaill.com': 'gmail.com',
  'gmil.com': 'gmail.com',
  'gnail.com': 'gmail.com',
  'gamil.com': 'gmail.com',
  'gmail.co': 'gmail.com',
  'gmail.con': 'gmail.com',
  'gmail.cm': 'gmail.com',
  'gmail.om': 'gmail.com',
  'gmail.cpm': 'gmail.com',
  'gmail.comm': 'gmail.com',
  'gmail.in': 'gmail.com',
  'googlemail.co': 'gmail.com',
  'hotmial.com': 'hotmail.com',
  'hotmal.com': 'hotmail.com',
  'hotmail.co': 'hotmail.com',
  'hotmail.con': 'hotmail.com',
  'yaho.com': 'yahoo.com',
  'yahoo.co': 'yahoo.com',
  'yahoo.con': 'yahoo.com',
  'yhoo.com': 'yahoo.com',
  'outlok.com': 'outlook.com',
  'outlook.co': 'outlook.com',
  'outlook.con': 'outlook.com',
  'outllok.com': 'outlook.com',
  'rediffmial.com': 'rediffmail.com',
  'rediffmal.com': 'rediffmail.com',
  'icloud.co': 'icloud.com',
  'icloud.con': 'icloud.com',
  'icoud.com': 'icloud.com',
  'protonmial.com': 'protonmail.com',
};

function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id) && String(new mongoose.Types.ObjectId(id)) === String(id);
}

function sanitizeString(value, maxLen = 200) {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/[<>]/g, '').slice(0, maxLen);
}

function isValidEmail(email) {
  const clean = String(email || '').trim().toLowerCase();
  if (!clean || clean.length > 254 || /\s/.test(clean) || clean.includes('..')) return false;
  return /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,24}$/.test(clean);
}

function getEmailSuggestion(email) {
  const clean = String(email || '').trim().toLowerCase();
  const parts = clean.split('@');
  if (parts.length !== 2) return null;
  const [local, domain] = parts;
  if (!local || !domain) return null;
  const suggestedDomain = COMMON_EMAIL_DOMAIN_TYPOS[domain];
  if (!suggestedDomain) return null;
  return {
    typedDomain: domain,
    suggestedDomain,
    suggestedEmail: `${local}@${suggestedDomain}`,
  };
}

function isValidPhone(phone) {
  const clean = String(phone || '').trim();
  if (!clean) return true; // optional field
  const digits = clean.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

async function verifyEmailDomainHasMx(email) {
  const domain = String(email || '').trim().toLowerCase().split('@')[1];
  if (!domain) return { ok: false, reason: 'missing_domain' };

  const lookup = dns.resolveMx(domain).then(
    (records) => ({ ok: Array.isArray(records) && records.length > 0, reason: records?.length ? 'ok' : 'no_mx' }),
    (err) => {
      const code = err?.code || '';
      if (code === 'ENOTFOUND' || code === 'ENODATA') {
        return { ok: false, reason: code };
      }
      // Temporary DNS hiccup — fail open so real customers aren't blocked
      return { ok: true, reason: 'dns_skipped' };
    }
  );

  const timeout = new Promise((resolve) =>
    setTimeout(() => resolve({ ok: true, reason: 'dns_timeout' }), 3500)
  );

  return Promise.race([lookup, timeout]);
}

function sanitizeObject(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) {
    return obj.map(sanitizeObject);
  }
  const clean = {};
  for (const [key, val] of Object.entries(obj)) {
    if (key.startsWith('$') || key.includes('.')) continue;
    clean[key] = typeof val === 'object' ? sanitizeObject(val) : val;
  }
  return clean;
}

function sanitizeRequest(req, res, next) {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeObject(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    req.query = sanitizeObject(req.query);
  }
  next();
}

module.exports = {
  isValidObjectId,
  sanitizeString,
  isValidEmail,
  getEmailSuggestion,
  isValidPhone,
  verifyEmailDomainHasMx,
  sanitizeRequest,
};
