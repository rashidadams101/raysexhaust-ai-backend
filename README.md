# Ray's Exhaust AI Backend

Production-ready API for website contact + chat with email delivery.

## Features
- `POST /api/message` customer lead capture -> owner email
- `POST /api/chat` instant assistant reply for chat widget
- `POST /api/reply` owner-to-customer email reply (API key protected)
- Optional image upload with file type/size controls
- Security middleware (`helmet`, CORS allowlist, rate limiting)
- `GET /health` status endpoint

## Setup
1. Install dependencies:
   `npm install`
2. Configure `.env` (see below)
3. Start server:
   `npm start`

## Required `.env`
```
PORT=5000
EMAIL_USER=rashidadams101@gmail.com
EMAIL_PASS=your_16_char_gmail_app_password
OWNER_EMAIL=info.raywelds@gmail.com
ALLOWED_ORIGINS=https://your-website-domain.com
REPLY_API_KEY=long_random_secret_key
```

## Optional `.env`
```
MAX_UPLOAD_SIZE_MB=5
RATE_LIMIT_CHAT_MAX=120
RATE_LIMIT_MESSAGE_MAX=25
RATE_LIMIT_REPLY_MAX=30
```

## Security Notes
- `EMAIL_PASS` must be a Gmail App Password.
- `/api/reply` requires `x-admin-key: <REPLY_API_KEY>` (or `Authorization: Bearer <REPLY_API_KEY>`).
- In production, set `ALLOWED_ORIGINS` and `REPLY_API_KEY` or the server will not boot.

## Frontend Integration
- Contact form and chat send customer messages to `POST /api/message`.
- Chat assistant responses come from `POST /api/chat`.
- If frontend/backend are on different domains, set this in your page before loading `script.js`:

```html
<script>
  window.RAYS_API_BASE = "https://your-backend-domain.com";
</script>
```

## API Endpoints
- `GET /health`
- `POST /api/chat` body: `{ "message": "..." }`
- `POST /api/message` body: JSON `{ "name": "...", "email": "...", "message": "..." }` or multipart with `image`
- `POST /api/reply` body: `{ "to": "...", "reply": "..." }` + admin key header
