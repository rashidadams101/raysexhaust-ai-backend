# Email Integration Setup for Ray's Exhaust AI Backend

## Prerequisites
- Node.js and npm installed
- Gmail account for sending emails

## Environment Variables (.env)
Set the following variables in raysexhaust-ai-backend/.env:

```
EMAIL_USER=info.raywelds@gmail.com
EMAIL_PASS=your_gmail_app_password
OWNER_EMAIL=info.raywelds@gmail.com
PORT=5000
```

> **Note:** For Gmail, you must use an App Password if 2FA is enabled. Do not use your main Gmail password.

## How It Works
- The backend uses Nodemailer to send emails via Gmail.
- POST to `/api/message` to send a message to the owner email.
- POST to `/api/reply` to send a reply to a user via email.

## Running the Backend

```
cd raysexhaust-ai-backend
npm install
node index.js
```

## Testing Email
Send a POST request to `http://localhost:5000/api/message` with JSON body:

```
{
  "name": "Your Name",
  "email": "your@email.com",
  "message": "Your message here."
}
```

If successful, the owner will receive an email.

---

For any issues, check the server logs for Nodemailer errors.
