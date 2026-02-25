# Email-Only Backend Setup

Your backend is now configured to send and receive messages via email only. All SMS, Twilio, and SendPlus code has been removed.

## How to Use
- Start the backend:
  ```
  cd raysexhaust-ai-backend
  npm install
  node index.js
  ```
- Send a POST request to `/api/message` to send a message to the owner email.
- Owner can reply via `/api/reply` (email only).

## Environment Variables (.env)
```
PORT=5000
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_email_password
OWNER_EMAIL=info.raywelds@gmail.com
```

## Troubleshooting
- Make sure your email credentials are correct.
- Check server logs for any Nodemailer errors.
- If using Gmail, use an App Password if 2FA is enabled.

---
For further help, contact your developer or support.