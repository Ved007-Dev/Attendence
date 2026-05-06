# Attendify

Attendify is a Vite + React attendance tracker for faculty teams. It supports:

- manual faculty login with email OTP verification
- Google sign-in with Google Identity Services
- student enrollment
- attendance marking
- local JSON Server data for development

## Local development

Run the app and the mock API in separate terminals:

```bash
npm run dev
npm run server
npm run auth
```

The app runs on `http://127.0.0.1:5173/`, the JSON API runs on `http://127.0.0.1:5000/`, and the OTP mail server runs on `http://localhost:5001/`.

## Email OTP setup

1. Copy `.env.example` to `.env`.
2. Set `VITE_OTP_API_URL` if your OTP server is not running on `http://localhost:5001`.
3. Add your SMTP settings:
   - `SMTP_HOST`
   - `SMTP_PORT`
   - `SMTP_SECURE`
   - `SMTP_USER`
   - `SMTP_PASS`
   - `SMTP_FROM`

The OTP server only unlocks the dashboard after the entered code is verified against the server-side OTP store. Without valid SMTP settings, the app will show an OTP delivery error and keep the user on the login page.

## Google sign-in setup

1. Copy `.env.example` to `.env`.
2. Set `VITE_GOOGLE_CLIENT_ID` to your Google OAuth Web client ID.
3. In Google Cloud, add these Authorized JavaScript origins for local development:
   - `http://localhost`
   - `http://localhost:5173`
   - `http://127.0.0.1:5173`

## Important note

The current Google integration signs users into the frontend by decoding the returned ID token in the browser. For production use, add a backend endpoint that verifies the Google ID token before creating an authenticated session.
