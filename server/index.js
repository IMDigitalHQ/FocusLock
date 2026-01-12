import express from 'express';
import nodemailer from 'nodemailer';
import cors from 'cors';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true
}));
app.use(express.json());

// Create email transporter for custom SMTP server
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'mail.focuslock.nl',
  port: parseInt(process.env.SMTP_PORT || '465'),
  secure: process.env.SMTP_PORT === '465', // true for 465, false for other ports
  auth: {
    user: process.env.EMAIL_USER || 'support@focuslock.nl',
    pass: process.env.EMAIL_PASS
  }
});

// Verify transporter configuration
transporter.verify((error, success) => {
  if (error) {
    console.error('Email transporter verification failed:', error);
  } else {
    console.log('Email transporter ready');
  }
});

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
      from: process.env.EMAIL_USER,
      to: process.env.RECIPIENT_EMAIL || 'michanvdhoek@gmail.com',
      subject: `Focus Lock Bug Report - ${new Date().toLocaleDateString()}`,
      text: emailContent,
      replyTo: process.env.EMAIL_USER
    };

    // Send email
    await transporter.sendMail(mailOptions);

    console.log('Bug report email sent successfully');
    res.json({
      success: true,
      message: 'Bug report submitted successfully'
    });

  } catch (error) {
    console.error('Error sending bug report:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to submit bug report. Please try again later.'
    });
  }
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'focuslock-backend',
    timestamp: new Date().toISOString()
  });
});

app.listen(PORT, () => {
  console.log(`Focus Lock backend running on port ${PORT}`);
});
