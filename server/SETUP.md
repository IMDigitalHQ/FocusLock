# Backend Setup Guide

## Quick Start

### 1. Install Dependencies

```bash
cd server
npm install
```

### 2. Configure Environment

Create a `.env` file from the example:

```bash
cp .env.example .env
```

Edit `.env` with your actual credentials:

```env
PORT=3001
FRONTEND_URL=http://localhost:3000

SMTP_HOST=mail.focuslock.nl
SMTP_PORT=465
EMAIL_USER=support@focuslock.nl
EMAIL_PASS=your-actual-password-here
RECIPIENT_EMAIL=michanvdhoek@gmail.com
```

### 3. Test the Connection

Start the server:

```bash
npm start
```

You should see:
```
Email transporter ready
Focus Lock backend running on port 3001
```

### 4. Test the Health Check

```bash
curl http://localhost:3001/api/health
```

Expected response:
```json
{
  "status": "ok",
  "service": "focuslock-backend",
  "timestamp": "2026-01-12T..."
}
```

### 5. Test Bug Report Submission

Open the Focus Lock app in your browser (http://localhost:3000), go to Settings, and submit a test bug report. Check your email at michanvdhoek@gmail.com.

## Troubleshooting

### Email Not Sending

1. **Check SMTP credentials** - Verify EMAIL_USER and EMAIL_PASS in `.env`
2. **Check port** - Try port 587 (STARTTLS) if 465 (SSL/TLS) doesn't work
3. **Check firewall** - Ensure outbound connections to mail.focuslock.nl are allowed
4. **Check logs** - Look for error messages in the console

### CORS Errors

Update FRONTEND_URL in `.env` to match your frontend URL:
- Development: `http://localhost:3000`
- Production: `https://focuslock.nl`

### Port Already in Use

Change the PORT in `.env` to a different port (e.g., 3002).

## Production Deployment

For production, consider:

1. **HTTPS** - Use a reverse proxy (nginx/Apache) with SSL certificates
2. **Process Manager** - Use PM2 to keep the server running:
   ```bash
   npm install -g pm2
   pm2 start index.js --name focuslock-backend
   pm2 save
   pm2 startup
   ```
3. **Environment Variables** - Set via hosting provider dashboard instead of `.env` file
4. **Rate Limiting** - Add rate limiting to prevent abuse
5. **Monitoring** - Set up logging and monitoring

## Support

For issues, contact: support@focuslock.nl
