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

const BRAND_LOGO_URL = 'https://swiftdesk-oxa9.onrender.com/brand/swiftdesk-app-icon.png';
const BRAND_SITE_URL = 'https://swiftdesk-oxa9.onrender.com';

async function sendVerificationOtpEmail({ to, name, otp, businessName }) {
  const safeName = escapeHtml(name || 'there');
  const safeBiz = escapeHtml(businessName || 'your restaurant');
  const subject = `SwiftDesk Verification Code: ${otp}`;
  const text = [
    `Hi ${name || 'there'},`,
    '',
    `Your SwiftDesk verification code for ${businessName || 'your restaurant'} is: ${otp}`,
    '',
    'This code is valid for 10 minutes. For your security, do not share this code with anyone.',
    '',
    'If you did not request this verification code, you can safely ignore this email.',
    '',
    'Regards,',
    'SwiftDesk Team',
    BRAND_SITE_URL,
  ].join('\n');

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">
    Your 6-digit SwiftDesk verification code is valid for 10 minutes.
  </div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f1f5f9;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:520px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="height:4px;background-color:#2563eb;font-size:0;line-height:0;">&nbsp;</td>
          </tr>
          <tr>
            <td style="padding:28px 32px 12px;">
              <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td style="vertical-align:middle;padding-right:10px;">
                    <img src="${BRAND_LOGO_URL}" width="32" height="32" alt="SwiftDesk" style="display:block;border-radius:8px;border:0;" />
                  </td>
                  <td style="vertical-align:middle;">
                    <span style="font-size:18px;font-weight:700;color:#0f172a;letter-spacing:-0.02em;">Swift<span style="color:#2563eb;">Desk</span></span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:8px 32px 24px;">
              <h1 style="margin:0 0 10px;font-size:20px;font-weight:700;color:#0f172a;line-height:1.3;">
                Verify your email address
              </h1>
              <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#475569;">
                Hi <strong style="color:#0f172a;">${safeName}</strong>, use the verification code below to activate your SwiftDesk workspace for <strong style="color:#0f172a;">${safeBiz}</strong>.
              </p>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 20px;">
                <tr>
                  <td align="center" style="background-color:#f8fafc;border:1px solid #cbd5e1;border-radius:12px;padding:18px 12px;">
                    <div style="font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:0.12em;color:#64748b;margin-bottom:6px;">
                      Verification Code
                    </div>
                    <div style="font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;font-size:32px;font-weight:700;letter-spacing:10px;color:#1d4ed8;padding-left:10px;">
                      ${otp}
                    </div>
                  </td>
                </tr>
              </table>
              <p style="margin:0 0 10px;font-size:13px;line-height:1.5;color:#475569;">
                This code expires in <strong>10 minutes</strong>. For your security, please do not share it with anyone.
              </p>
              <p style="margin:0;font-size:12px;line-height:1.5;color:#64748b;">
                If you did not create a SwiftDesk account, you can safely ignore this message.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 32px;background-color:#f8fafc;border-top:1px solid #e2e8f0;">
              <p style="margin:0 0 4px;font-size:12px;font-weight:600;color:#334155;">
                SwiftDesk &middot; One Platform. Every Order.
              </p>
              <p style="margin:0;font-size:11px;color:#64748b;">
                Automated account security email from <a href="${BRAND_SITE_URL}" style="color:#2563eb;text-decoration:none;">SwiftDesk</a>. Need help? Reply to this email.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
  return sendEmail({ to, subject, html, text });
}

async function sendPasswordResetEmail({ to, name, resetUrl }) {
  const safeName = escapeHtml(name || 'there');
  const subject = 'Reset your SwiftDesk password';
  const text = [
    `Hi ${name || 'there'},`,
    '',
    'We received a request to reset your SwiftDesk password.',
    'Use the link below within 30 minutes:',
    resetUrl,
    '',
    'If you did not request a password reset, you can safely ignore this email.',
    '',
    'Regards,',
    'SwiftDesk Team',
  ].join('\n');
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">
    Password reset link for your SwiftDesk account (valid for 30 minutes).
  </div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f1f5f9;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:520px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
          <tr><td style="height:4px;background-color:#2563eb;font-size:0;line-height:0;">&nbsp;</td></tr>
          <tr>
            <td style="padding:28px 32px 12px;">
              <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td style="vertical-align:middle;padding-right:10px;">
                    <img src="${BRAND_LOGO_URL}" width="32" height="32" alt="SwiftDesk" style="display:block;border-radius:8px;border:0;" />
                  </td>
                  <td style="vertical-align:middle;">
                    <span style="font-size:18px;font-weight:700;color:#0f172a;">Swift<span style="color:#2563eb;">Desk</span></span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:8px 32px 24px;">
              <h1 style="margin:0 0 10px;font-size:20px;font-weight:700;color:#0f172a;">Reset your password</h1>
              <p style="margin:0 0 22px;font-size:14px;line-height:1.6;color:#475569;">
                Hi <strong style="color:#0f172a;">${safeName}</strong>, click the button below to set a new password for your SwiftDesk account. This link expires in 30 minutes.
              </p>
              <a href="${resetUrl}" style="display:inline-block;padding:12px 24px;background-color:#2563eb;color:#ffffff;text-decoration:none;border-radius:10px;font-weight:600;font-size:14px;">
                Reset Password
              </a>
              <p style="margin:20px 0 0;font-size:12px;line-height:1.5;color:#64748b;">
                If you did not request this, you can safely ignore this email. Your password will remain unchanged.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 32px;background-color:#f8fafc;border-top:1px solid #e2e8f0;">
              <p style="margin:0;font-size:12px;font-weight:600;color:#334155;">SwiftDesk &middot; One Platform. Every Order.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
  return sendEmail({ to, subject, html, text });
}

module.exports = {
  isEmailConfigured,
  sendEmail,
  sendVerificationOtpEmail,
  sendPasswordResetEmail,
};
