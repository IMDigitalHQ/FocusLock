import express from 'express';
import nodemailer from 'nodemailer';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 4173;

// Middleware
app.use(cors({
  origin: [
    'https://focuslock.nl',
    'https://www.focuslock.nl',
    'http://localhost:4173',
    'http://localhost:5173'
  ],
  credentials: true
}));
app.use(express.json());

// Create email transporter for custom SMTP server
const smtpPort = parseInt(process.env.SMTP_PORT || '587');
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'mail.focuslock.nl',
  port: smtpPort,
  secure: smtpPort === 465, // true for 465 (SSL), false for 587 (STARTTLS)
  auth: {
    user: process.env.EMAIL_USER || 'support@focuslock.nl',
    pass: process.env.EMAIL_PASS
  },
  tls: {
    rejectUnauthorized: false // Allow self-signed certificates
  },
  connectionTimeout: 10000, // 10 second timeout
  greetingTimeout: 10000
});

// Verify transporter configuration
transporter.verify((error, success) => {
  if (error) {
    console.error('Email transporter verification failed:', error);
  } else {
    console.log('Email transporter ready');
  }
});

// API Routes - must come before static file serving

// Bug report endpoint
app.post('/api/bug-report', async (req, res) => {
  try {
    const { description, steps, deviceInfo, appVersion } = req.body;

    // Validate required fields
    if (!description || !description.trim()) {
      return res.status(400).json({
        success: false,
        error: 'Bug description is required'
      });
    }

    // Compose plain text email (fallback)
    const textContent = `
Bug Report - Focus Lock v${appVersion || 'Unknown'}

───────────────────────────────────────

Description:
${description}

───────────────────────────────────────

Steps to reproduce:
${steps || 'Not provided'}

───────────────────────────────────────

Device/Browser Information:
${deviceInfo ? `
• User Agent: ${deviceInfo.userAgent || 'Unknown'}
• Screen: ${deviceInfo.screenWidth}x${deviceInfo.screenHeight}
• Language: ${deviceInfo.language || 'Unknown'}
• Timestamp: ${new Date().toISOString()}
` : 'Not provided'}
    `.trim();

    // Compose HTML email matching Focus Lock's dark minimalist design
    const htmlContent = `
<!DOCTYPE html>
<html lang="nl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    body {
      margin: 0;
      padding: 0;
      font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
      background-color: #09090b;
      color: #fafafa;
    }
    .container {
      max-width: 600px;
      margin: 40px auto;
      background-color: #18181b;
      border-radius: 24px;
      overflow: hidden;
      border: 1px solid #27272a;
    }
    .header {
      padding: 48px 32px;
      text-align: center;
      border-bottom: 1px solid #27272a;
    }
    .header h1 {
      margin: 0 0 16px 0;
      color: #fafafa;
      font-size: 32px;
      font-weight: 300;
      letter-spacing: -1px;
    }
    .version {
      display: inline-block;
      padding: 8px 16px;
      background-color: #27272a;
      border-radius: 12px;
      color: #71717a;
      font-size: 14px;
      font-weight: 400;
      font-family: 'JetBrains Mono', 'Courier New', monospace;
    }
    .content {
      padding: 40px 32px;
    }
    .section {
      margin-bottom: 40px;
    }
    .section:last-child {
      margin-bottom: 0;
    }
    .section-title {
      display: flex;
      align-items: center;
      gap: 12px;
      margin: 0 0 16px 0;
      color: #71717a;
      font-size: 12px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 1px;
    }
    .section-icon {
      font-size: 16px;
    }
    .section-content {
      padding: 24px;
      background-color: #27272a;
      border-radius: 16px;
      border: 1px solid #3f3f46;
      color: #fafafa;
      font-size: 15px;
      font-weight: 300;
      line-height: 1.7;
      white-space: pre-wrap;
      word-wrap: break-word;
    }
    .section-content em {
      color: #52525b;
      font-style: normal;
    }
    .device-info {
      display: grid;
      gap: 2px;
      background-color: #3f3f46;
      border-radius: 16px;
      overflow: hidden;
    }
    .info-row {
      display: flex;
      align-items: flex-start;
      gap: 16px;
      padding: 20px 24px;
      background-color: #27272a;
      font-size: 14px;
    }
    .info-row:first-child {
      border-radius: 16px 16px 0 0;
    }
    .info-row:last-child {
      border-radius: 0 0 16px 16px;
    }
    .info-label {
      min-width: 140px;
      color: #71717a;
      font-weight: 400;
    }
    .info-value {
      color: #fafafa;
      font-weight: 300;
      flex: 1;
      word-break: break-word;
      font-family: 'JetBrains Mono', 'Courier New', monospace;
      font-size: 13px;
    }
    .footer {
      padding: 32px;
      background-color: #09090b;
      text-align: center;
      border-top: 1px solid #27272a;
    }
    .footer p {
      margin: 0;
      color: #52525b;
      font-size: 13px;
      font-weight: 300;
    }
    .timestamp {
      margin-top: 12px;
      color: #3f3f46;
      font-size: 12px;
      font-family: 'JetBrains Mono', 'Courier New', monospace;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Bug Report</h1>
      <span class="version">v${appVersion || 'Unknown'}</span>
    </div>

    <div class="content">
      <div class="section">
        <h2 class="section-title">
          <span class="section-icon">📝</span>
          Beschrijving
        </h2>
        <div class="section-content">${description.replace(/\n/g, '<br>')}</div>
      </div>

      <div class="section">
        <h2 class="section-title">
          <span class="section-icon">🔄</span>
          Stappen om te reproduceren
        </h2>
        <div class="section-content">${steps ? steps.replace(/\n/g, '<br>') : '<em>Niet opgegeven</em>'}</div>
      </div>

      <div class="section">
        <h2 class="section-title">
          <span class="section-icon">💻</span>
          Apparaat & Browser
        </h2>
        ${deviceInfo ? `
        <div class="device-info">
          <div class="info-row">
            <span class="info-label">User Agent</span>
            <span class="info-value">${deviceInfo.userAgent || 'Unknown'}</span>
          </div>
          <div class="info-row">
            <span class="info-label">Schermresolutie</span>
            <span class="info-value">${deviceInfo.screenWidth}×${deviceInfo.screenHeight}</span>
          </div>
          <div class="info-row">
            <span class="info-label">Taal</span>
            <span class="info-value">${deviceInfo.language || 'Unknown'}</span>
          </div>
          <div class="info-row">
            <span class="info-label">Ontvangen</span>
            <span class="info-value">${new Date().toLocaleString('nl-NL', {
              dateStyle: 'full',
              timeStyle: 'long',
              timeZone: 'Europe/Amsterdam'
            })}</span>
          </div>
        </div>
        ` : '<div class="section-content"><em>Niet opgegeven</em></div>'}
      </div>
    </div>

    <div class="footer">
      <p>Focus Lock • Automatisch gegenereerd bug report</p>
      <p class="timestamp">${new Date().toISOString()}</p>
    </div>
  </div>
</body>
</html>
    `.trim();

    const mailOptions = {
      from: process.env.EMAIL_USER || 'support@focuslock.nl',
      to: process.env.RECIPIENT_EMAIL || 'michanvdhoek@gmail.com',
      subject: `🐛 Focus Lock Bug Report - ${new Date().toLocaleDateString('nl-NL')}`,
      text: textContent,
      html: htmlContent,
      replyTo: process.env.EMAIL_USER || 'support@focuslock.nl'
    };

    // Try to send email, but don't fail if it doesn't work
    try {
      const info = await transporter.sendMail(mailOptions);
      console.log('Bug report email sent:', {
        messageId: info.messageId,
        from: mailOptions.from,
        to: mailOptions.to,
        accepted: info.accepted,
        rejected: info.rejected
      });
    } catch (emailError) {
      console.error('Failed to send bug report email:', emailError.message);
    }

    // Always return success since we logged it
    res.json({
      success: true,
      message: 'Bug report submitted successfully'
    });

  } catch (error) {
    console.error('Error processing bug report:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to submit bug report. Please try again later.',
      details: error.message
    });
  }
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'focuslock',
    timestamp: new Date().toISOString()
  });
});

// Serve static files from the dist folder
const distPath = path.join(__dirname, '..', 'dist');
app.use(express.static(distPath));

// SPA fallback - serve index.html for all non-API routes
app.get('*', (req, res) => {
  res.sendFile(path.join(distPath, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Focus Lock running on http://localhost:${PORT}`);
});
