# Focus Lock Backend

Backend service for handling bug report emails from Focus Lock app.

## Setup

1. **Install dependencies:**
   ```bash
   cd server
   npm install
   ```

2. **Configure environment variables:**
   - Copy `.env.example` to `.env`
   - Fill in your SMTP credentials:
     - `SMTP_HOST`: mail.focuslock.nl (default)
     - `SMTP_PORT`: 465 for SSL/TLS or 587 for STARTTLS (default: 465)
     - `EMAIL_USER`: support@focuslock.nl
     - `EMAIL_PASS`: Your support@focuslock.nl email password
     - `RECIPIENT_EMAIL`: Email address to receive bug reports (default: michanvdhoek@gmail.com)

3. **Start the server:**
   ```bash
   npm start
   ```

   For development with auto-reload:
   ```bash
   npm run dev
   ```

## API Endpoints

### POST `/api/bug-report`

Submit a bug report.

**Request Body:**
```json
{
  "description": "Bug description (required)",
  "steps": "Steps to reproduce (optional)",
  "deviceInfo": {
    "userAgent": "Browser user agent",
    "screenWidth": 1920,
    "screenHeight": 1080,
    "language": "en-US"
  },
  "appVersion": "2.0.17"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Bug report submitted successfully"
}
```

### GET `/api/health`

Health check endpoint.

**Response:**
```json
{
  "status": "ok",
  "service": "focuslock-backend",
  "timestamp": "2026-01-12T10:30:00.000Z"
}
```

## Production Deployment

For production deployment, consider:
- Using environment variables from your hosting provider
- Setting up HTTPS
- Configuring CORS for your production frontend URL
- Adding rate limiting to prevent abuse
- Using a process manager like PM2

## SMTP Configuration

This server uses the FocusLock mail server (mail.focuslock.nl) with the following configuration:

- **SMTP Host:** mail.focuslock.nl
- **Port 465:** SSL/TLS (recommended, default)
- **Port 587:** STARTTLS (alternative)
- **Username:** support@focuslock.nl
- **From Address:** support@focuslock.nl
- **To Address:** michanvdhoek@gmail.com (configurable via RECIPIENT_EMAIL)

The server will send bug reports from support@focuslock.nl to the configured recipient email address.
