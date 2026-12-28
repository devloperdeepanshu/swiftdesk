const https = require('https');
const nodemailer = require('nodemailer');
const env = require('../config/env');

function isGmailScriptConfigured() {
  return Boolean(env.gmailScriptUrl);
}

function isBrevoConfigured() {
  return Boolean(env.brevoApiKey);
}

function isResendConfigured() {
  return Boolean(env.resendApiKey);
}

function isSmtpConfigured() {
  return Boolean(env.smtpUser && env.smtpPass);
}

function isEmailConfigured() {
  return isGmailScriptConfigured() || isBrevoConfigured() || isResendConfigured() || isSmtpConfigured();
}

function cleanSmtpPass(raw) {
  return String(raw || '').replace(/\s+/g, '');
}

function parseFromHeader(raw) {
  const str = String(raw || '').trim();
  const match = str.match(/^(.*?)<([^>]+)>$/);
  if (match) {
    return {
      name: match[1].trim().replace(/^["']|["']$/g, '') || 'SwiftDesk',
      email: match[2].trim(),
    };
  }
  return { name: 'SwiftDesk', email: str || env.smtpUser || 'noreply@swiftdesk.in' };
}

function createSmtpTransport(host, port, secure) {
  return nodemailer.createTransport({
    host,
    port,
    secure,
    family: 4, // avoid IPv6 ENETUNREACH/hangs on cloud containers
    auth: {
      user: String(env.smtpUser || '').trim(),
      pass: cleanSmtpPass(env.smtpPass),
    },
    connectionTimeout: 7000,
    greetingTimeout: 7000,
    socketTimeout: 9000,
  });
}

async function sendViaSmtpWithFallback({ to, subject, html, text }) {
  const host = env.smtpHost || 'smtp.gmail.com';
  const primaryPort = env.smtpPort || 587;
  const primarySecure = env.smtpSecure || primaryPort === 465;

  const attempts = [
    { port: primaryPort, secure: primarySecure },
    ...(primaryPort === 465
      ? [{ port: 587, secure: false }]
      : [{ port: 465, secure: true }]),
  ];

  let lastErr = null;
  for (const cfg of attempts) {
    try {
      const transporter = createSmtpTransport(host, cfg.port, cfg.secure);
      await transporter.sendMail({
        from: env.emailFrom,
        to,
        subject,
        html,
        text,
      });
      return { provider: 'smtp', port: cfg.port };
    } catch (err) {
      lastErr = err;
      // Don't retry another port if credentials themselves were rejected
      if (err?.code === 'EAUTH' || err?.responseCode === 535 || err?.responseCode === 534) {
        throw err;
      }
    }
  }
  throw lastErr;
}

function httpsJsonPost({ hostname, path, headers, payload }) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify(payload);
    const req = https.request(
      {
        hostname,
        path,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'Content-Length': Buffer.byteLength(body),
          ...headers,
        },
        timeout: 12000,
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => { data += chunk; });
        res.on('end', () => {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            return resolve({ statusCode: res.statusCode });
          }
          const err = new Error(`Email delivery failed (HTTP ${res.statusCode}): ${data.slice(0, 180)}`);
          err.statusCode = 502;
          err.code = 'EMAIL_DELIVERY_FAILED';
          return reject(err);
        });
      }
    );
    req.on('error', (err) => {
      err.statusCode = 502;
      err.code = err.code || 'EMAIL_DELIVERY_FAILED';
      reject(err);
    });
    req.on('timeout', () => {
      req.destroy();
      const err = new Error('Email request timed out.');
      err.statusCode = 502;
      err.code = 'ETIMEDOUT';
      reject(err);
    });
    req.write(body);
    req.end();
  });
}

async function sendViaGmailScript({ to, subject, html, text }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(env.gmailScriptUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      redirect: 'follow',
      signal: controller.signal,
      body: JSON.stringify({
        secret: env.gmailScriptSecret || '',
        to: Array.isArray(to) ? to.join(',') : to,
        subject,
        html,
        text,
        fromName: parseFromHeader(env.emailFrom).name || 'SwiftDesk',
      }),
    });
    const raw = await res.text();
    let parsed = null;
    try {
      parsed = JSON.parse(raw);
    } catch (e) {
      // Apps Script may return plain HTML error page on misconfigured deployment
    }
    if (!res.ok || (parsed && parsed.ok === false)) {
      const err = new Error(parsed?.error || `Gmail script failed (HTTP ${res.status}).`);
      err.statusCode = 502;
      err.code = parsed?.error === 'unauthorized' ? 'EAUTH' : 'GMAIL_SCRIPT_ERROR';
      throw err;
    }
    if (!parsed && !/ok|sent|true/i.test(raw)) {
      const err = new Error('Gmail script returned unexpected response. Make sure access is set to Anyone.');
      err.statusCode = 502;
      err.code = 'GMAIL_SCRIPT_ERROR';
      throw err;
    }
    return { provider: 'gmail_script' };
  } catch (err) {
    if (err.name === 'AbortError') {
      const tErr = new Error('Gmail script request timed out.');
      tErr.statusCode = 502;
      tErr.code = 'ETIMEDOUT';
      throw tErr;
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function sendViaBrevo({ to, subject, html, text }) {
  const sender = parseFromHeader(env.emailFrom);
  const recipients = (Array.isArray(to) ? to : [to]).map((email) => ({ email }));
  await httpsJsonPost({
    hostname: 'api.brevo.com',
    path: '/v3/smtp/email',
    headers: { 'api-key': env.brevoApiKey },
    payload: {
      sender,
      to: recipients,
      subject,
      htmlContent: html,
      textContent: text,
    },
  });
  return { provider: 'brevo' };
}

async function sendViaResend({ to, subject, html, text }) {
  await httpsJsonPost({
    hostname: 'api.resend.com',
    path: '/emails',
    headers: { Authorization: `Bearer ${env.resendApiKey}` },
    payload: {
      from: env.emailFrom,
      to: Array.isArray(to) ? to : [to],
      subject,
      html,
      text,
    },
  });
  return { provider: 'resend' };
}

async function sendEmail({ to, subject, html, text }) {
  if (isGmailScriptConfigured()) {
    return sendViaGmailScript({ to, subject, html, text });
  }
  if (isBrevoConfigured()) {
    return sendViaBrevo({ to, subject, html, text });
  }
  if (isResendConfigured()) {
    return sendViaResend({ to, subject, html, text });
  }
  if (isSmtpConfigured()) {
    return sendViaSmtpWithFallback({ to, subject, html, text });
  }
  return { skipped: true };
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function sendVerificationOtpEmail({ to, name, otp, businessName }) {
  const safeName = escapeHtml(name || 'there');
  const safeBiz = escapeHtml(businessName || 'your restaurant');
  const subject = `${otp} is your SwiftDesk verification code`;
  const text = `Hi ${name || 'there'},\n\nYour 6-digit SwiftDesk verification code for ${businessName || 'your restaurant'} is: ${otp}\n\nThis code expires in 10 minutes. If you did not request this, please ignore this email.\n\n— SwiftDesk`;
  const html = `
    <div style="font-family:Inter,Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#f8fafc;border-radius:16px;border:1px solid #e2e8f0;">
      <h2 style="margin:0 0 8px;color:#0f172a;font-size:20px;">Verify your SwiftDesk account</h2>
      <p style="margin:0 0 18px;color:#475569;font-size:14px;line-height:1.5;">
        Hi <strong>${safeName}</strong>, enter this 6-digit code to verify <strong>${safeBiz}</strong>:
      </p>
      <div style="background:#ffffff;border:2px solid #2563eb;border-radius:12px;padding:18px;text-align:center;margin-bottom:18px;">
        <span style="font-size:34px;font-weight:800;letter-spacing:10px;color:#1e40af;font-family:monospace;">${otp}</span>
      </div>
      <p style="margin:0;color:#64748b;font-size:12px;line-height:1.5;">
        This code expires in <strong>10 minutes</strong>. Never share your OTP with anyone.
      </p>
    </div>
  `;
  return sendEmail({ to, subject, html, text });
}

async function sendPasswordResetEmail({ to, name, resetUrl }) {
  const safeName = escapeHtml(name || 'there');
  const subject = 'Reset your SwiftDesk password';
  const text = `Hi ${name || 'there'},\n\nReset your SwiftDesk password using this link (expires in 30 minutes):\n${resetUrl}\n\nIf you did not request this, please ignore this email.\n\n— SwiftDesk`;
  const html = `
    <div style="font-family:Inter,Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#f8fafc;border-radius:16px;border:1px solid #e2e8f0;">
      <h2 style="margin:0 0 8px;color:#0f172a;font-size:20px;">Reset your password</h2>
      <p style="margin:0 0 18px;color:#475569;font-size:14px;line-height:1.5;">
        Hi <strong>${safeName}</strong>, click the button below to choose a new password. This link expires in 30 minutes.
      </p>
      <a href="${resetUrl}" style="display:inline-block;padding:12px 22px;background:#2563eb;color:#ffffff;text-decoration:none;border-radius:10px;font-weight:700;font-size:14px;">
        Reset Password
      </a>
      <p style="margin:18px 0 0;color:#64748b;font-size:12px;">
        If you didn't request this, you can safely ignore this email.
      </p>
    </div>
  `;
  return sendEmail({ to, subject, html, text });
}

module.exports = {
  isEmailConfigured,
  sendEmail,
  sendVerificationOtpEmail,
  sendPasswordResetEmail,
};
