import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import nodemailer from 'nodemailer';

dotenv.config({ quiet: true });

const app = express();
const PORT = Number(process.env.OTP_PORT || 5001);
const OTP_LENGTH = 6;
const OTP_TTL_SECONDS = Number(process.env.OTP_TTL_SECONDS || 300);
const OTP_RESEND_COOLDOWN_SECONDS = Number(process.env.OTP_RESEND_COOLDOWN_SECONDS || 30);
const OTP_MAX_ATTEMPTS = Number(process.env.OTP_MAX_ATTEMPTS || 5);
const allowedOrigins = new Set(
  (process.env.OTP_ALLOWED_ORIGINS || 'http://127.0.0.1:5173,http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
);
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const otpStore = new Map();

const smtpConfig = {
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT || 587),
  secure: String(process.env.SMTP_SECURE || 'false').toLowerCase() === 'true',
  auth: process.env.SMTP_USER && process.env.SMTP_PASS ? {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  } : undefined,
};

const hasMailConfig = Boolean(
  smtpConfig.host
  && smtpConfig.port
  && smtpConfig.auth?.user
  && smtpConfig.auth?.pass
  && process.env.SMTP_FROM
);

const transporter = hasMailConfig ? nodemailer.createTransport(smtpConfig) : null;

const secondsUntil = (timestamp) => Math.max(0, Math.ceil((timestamp - Date.now()) / 1000));

const createOtp = () => String(Math.floor(Math.random() * (10 ** OTP_LENGTH))).padStart(OTP_LENGTH, '0');

const normalizeEmail = (value) => value.trim().toLowerCase();

const getOtpSubject = (mode) => mode === 'signup'
  ? 'Attendify sign-up verification code'
  : 'Attendify login verification code';

const getOtpMailBody = ({ code, email, expiresInSeconds, mode }) => {
  const actionLabel = mode === 'signup' ? 'complete your Attendify sign-up' : 'log in to Attendify';
  const expiresInMinutes = Math.max(1, Math.ceil(expiresInSeconds / 60));

  return {
    subject: getOtpSubject(mode),
    text: [
      `Use this one-time password to ${actionLabel}: ${code}`,
      '',
      `This code was requested for ${email}.`,
      `It expires in ${expiresInMinutes} minute${expiresInMinutes === 1 ? '' : 's'}.`,
      '',
      'If you did not request this code, you can ignore this email.',
    ].join('\n'),
    html: `
      <div style="font-family: Arial, sans-serif; color: #111827; line-height: 1.5;">
        <h2 style="margin-bottom: 12px;">Attendify verification code</h2>
        <p style="margin: 0 0 16px;">Use the code below to ${actionLabel}.</p>
        <div style="display: inline-block; padding: 14px 20px; border-radius: 8px; background: #eef2ff; color: #312e81; font-size: 28px; font-weight: 700; letter-spacing: 4px;">
          ${code}
        </div>
        <p style="margin: 16px 0 0;">This code was requested for <strong>${email}</strong> and expires in ${expiresInMinutes} minute${expiresInMinutes === 1 ? '' : 's'}.</p>
        <p style="margin: 12px 0 0; color: #6b7280;">If you did not request this code, you can ignore this email.</p>
      </div>
    `,
  };
};

const sendJsonError = (res, status, message, extra = {}) => res.status(status).json({ message, ...extra });

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(origin)) {
      callback(null, true);
      return;
    }

    callback(new Error(`Origin ${origin} is not allowed for the OTP server.`));
  },
}));
app.use(express.json());

app.get('/auth/health', async (_req, res) => {
  if (!transporter) {
    res.json({
      ok: true,
      emailEnabled: false,
      message: 'SMTP settings are missing. Add them to .env before sending OTP emails.',
    });
    return;
  }

  try {
    await transporter.verify();
    res.json({ ok: true, emailEnabled: true });
  } catch (error) {
    res.status(503).json({
      ok: false,
      emailEnabled: false,
      message: 'SMTP connection failed. Check your mail credentials.',
    });
  }
});

app.post('/auth/send-otp', async (req, res) => {
  const email = typeof req.body?.email === 'string' ? normalizeEmail(req.body.email) : '';
  const mode = req.body?.mode === 'signup' ? 'signup' : 'login';

  if (!email || !emailPattern.test(email)) {
    return sendJsonError(res, 400, 'Enter a valid email address before requesting an OTP.');
  }

  // If SMTP is not configured, we'll just log the OTP to the console for development purposes
  if (!transporter) {
    console.warn(`[DEV MODE] SMTP not configured. OTP for ${email} is: ${code}`);
  }

  const existingRecord = otpStore.get(email);
  if (existingRecord?.nextSendAllowedAt && existingRecord.nextSendAllowedAt > Date.now()) {
    return sendJsonError(
      res,
      429,
      `Please wait ${secondsUntil(existingRecord.nextSendAllowedAt)} seconds before requesting another OTP.`,
      { retryAfterSeconds: secondsUntil(existingRecord.nextSendAllowedAt) }
    );
  }

  const code = createOtp();
  const expiresAt = Date.now() + (OTP_TTL_SECONDS * 1000);
  const nextSendAllowedAt = Date.now() + (OTP_RESEND_COOLDOWN_SECONDS * 1000);
  const mailBody = getOtpMailBody({
    code,
    email,
    expiresInSeconds: OTP_TTL_SECONDS,
    mode,
  });

  try {
    if (transporter) {
      await transporter.sendMail({
        from: process.env.SMTP_FROM,
        to: email,
        subject: mailBody.subject,
        text: mailBody.text,
        html: mailBody.html,
      });
    }

    otpStore.set(email, {
      code,
      expiresAt,
      nextSendAllowedAt,
      attemptsRemaining: OTP_MAX_ATTEMPTS,
      mode,
    });

    return res.json({
      ok: true,
      email,
      expiresInSeconds: OTP_TTL_SECONDS,
      retryAfterSeconds: OTP_RESEND_COOLDOWN_SECONDS,
      message: `We sent a ${OTP_LENGTH}-digit OTP to ${email}.`,
    });
  } catch (error) {
    console.error('Unable to send OTP email:', error);
    return sendJsonError(res, 502, 'Unable to send the OTP email right now. Check your SMTP settings and try again.');
  }
});

app.post('/auth/verify-otp', (req, res) => {
  const email = typeof req.body?.email === 'string' ? normalizeEmail(req.body.email) : '';
  const submittedOtp = typeof req.body?.otp === 'string' ? req.body.otp.trim() : '';

  if (!email || !emailPattern.test(email)) {
    return sendJsonError(res, 400, 'Enter the same email address that received the OTP.');
  }

  if (!submittedOtp || submittedOtp.length !== OTP_LENGTH) {
    return sendJsonError(res, 400, `Enter the ${OTP_LENGTH}-digit OTP from your email.`);
  }

  const otpRecord = otpStore.get(email);

  if (!otpRecord) {
    return sendJsonError(res, 404, 'No active OTP was found for this email. Request a new code to continue.');
  }

  if (otpRecord.expiresAt <= Date.now()) {
    otpStore.delete(email);
    return sendJsonError(res, 410, 'This OTP has expired. Request a new code to continue.');
  }

  if (otpRecord.code !== submittedOtp) {
    otpRecord.attemptsRemaining -= 1;

    if (otpRecord.attemptsRemaining <= 0) {
      otpStore.delete(email);
      return sendJsonError(res, 429, 'Too many incorrect OTP attempts. Request a new code to continue.');
    }

    otpStore.set(email, otpRecord);
    return sendJsonError(
      res,
      401,
      `Incorrect OTP. ${otpRecord.attemptsRemaining} attempt${otpRecord.attemptsRemaining === 1 ? '' : 's'} remaining.`
    );
  }

  otpStore.delete(email);
  return res.json({
    ok: true,
    verified: true,
    email,
    message: 'OTP verified successfully.',
  });
});

app.post('/api/send-absence-email', async (req, res) => {
  const { studentName, studentEmail, date, time } = req.body;
  if (!studentEmail || !emailPattern.test(studentEmail)) {
    return sendJsonError(res, 400, 'Invalid student email address.');
  }

  if (!transporter) {
    console.warn(`[DEV MODE] SMTP not configured. Absence email for ${studentEmail} would have been sent.`);
    return res.json({ ok: true, message: 'Absence email simulated successfully.' });
  }

  const subject = `Attendance Notice: Absence on ${date}`;
  const text = `Hello ${studentName},\n\nYou were marked absent for the class on ${date} at ${time}.\nPlease provide a reason for your absence to your class teacher.\n\nRegards,\nAttendify Faculty`;
  const html = `
    <div style="font-family: Arial, sans-serif; color: #111827; line-height: 1.5;">
      <h2>Attendance Notice</h2>
      <p>Hello <strong>${studentName}</strong>,</p>
      <p>You were marked <strong>absent</strong> for the class on <strong>${date}</strong> at <strong>${time}</strong>.</p>
      <p>Please provide a reason for your absence to your class teacher as soon as possible.</p>
      <p style="margin-top: 20px; color: #6b7280; font-size: 0.9em;">Regards,<br/>Attendify Faculty</p>
    </div>
  `;

  try {
    await transporter.sendMail({
      from: process.env.SMTP_FROM,
      to: studentEmail,
      subject,
      text,
      html,
    });
    return res.json({ ok: true, message: 'Absence email sent successfully.' });
  } catch (error) {
    console.error('Unable to send absence email:', error);
    return sendJsonError(res, 502, 'Unable to send the absence email.');
  }
});

setInterval(() => {
  const now = Date.now();

  for (const [email, otpRecord] of otpStore.entries()) {
    if (otpRecord.expiresAt <= now) {
      otpStore.delete(email);
    }
  }
}, 60_000).unref?.();

app.listen(PORT, async () => {
  if (transporter) {
    try {
      await transporter.verify();
      console.log(`OTP mail server is running on http://localhost:${PORT} with SMTP delivery enabled.`);
      return;
    } catch (error) {
      console.warn('OTP server started, but SMTP verification failed:', error.message);
    }
  }

  console.warn(`OTP server is running on http://localhost:${PORT}, but SMTP is not configured yet.`);
});
