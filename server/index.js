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

    // Log bug report to console (fallback if email fails)
    console.log('===== BUG REPORT =====');
    console.log('Version:', appVersion || 'Unknown');
    console.log('Description:', description);
    console.log('Steps:', steps || 'Not provided');
    console.log('Device Info:', JSON.stringify(deviceInfo, null, 2));
    console.log('======================');

    // Compose email
    const emailContent = `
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

    const mailOptions = {
      from: process.env.EMAIL_USER || 'support@focuslock.nl',
      to: process.env.RECIPIENT_EMAIL || 'michanvdhoek@gmail.com',
      subject: `Focus Lock Bug Report - ${new Date().toLocaleDateString()}`,
      text: emailContent,
      replyTo: process.env.EMAIL_USER || 'support@focuslock.nl'
    };

    // Try to send email, but don't fail if it doesn't work
    try {
      await transporter.sendMail(mailOptions);
      console.log('Bug report email sent successfully');
    } catch (emailError) {
      console.error('Failed to send email, but bug report was logged:', emailError.message);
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
