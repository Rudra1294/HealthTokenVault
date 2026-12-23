# HealthTokenVault

## Render deployment

### Backend Web Service

- Repository root: `server`
- Build command: `npm install`
- Start command: `npm start`
- Runtime variables:
  - `PORT=5000` (Render sets this automatically)
  - `MONGODB_URI`
  - `MONGODB_TEST_URI` only for test execution
  - `JWT_SECRET`
  - `CLIENT_URL` can be one origin or a comma-separated origin list

### Frontend Static Site

- Repository root: `client`
- Build command: `npm run build`
- Publish directory: `dist`
- Runtime build variables:
  - `VITE_API_URL=https://<backend-service>.onrender.com/api/v1`
  - `VITE_SOCKET_URL=https://<backend-service>.onrender.com`

Configure the Static Site rewrite rule:

- Source: `/*`
- Destination: `/index.html`
- Action: `Rewrite`

The repository also includes `client/public/_redirects` with `/* /index.html 200` for platforms that consume Netlify-style redirects.
