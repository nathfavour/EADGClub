import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Simple Health Check
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', service: 'Cosc Audio Engine' });
  });

  // GitHub OAuth Routes
  app.get('/api/auth/github', (req, res) => {
    const redirect_uri = `${process.env.APP_URL}/auth/github/callback`;
    const url = `https://github.com/login/oauth/authorize?client_id=${process.env.GIT_CLIENT_ID}&redirect_uri=${redirect_uri}&scope=repo`;
    res.json({ url });
  });

  app.get('/auth/github/callback', async (req, res) => {
    const { code } = req.query;
    
    // Exchange code for token
    const tokenResponse = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify({
        client_id: process.env.GIT_CLIENT_ID,
        client_secret: process.env.GIT_CLIENT_SECRET,
        code
      })
    });
    
    const data: any = await tokenResponse.json();
    
    res.send(`
      <html>
        <body>
          <script>
            window.opener.postMessage({ type: 'GIT_AUTH_SUCCESS', token: '${data.access_token}' }, '*');
            window.close();
          </script>
        </body>
      </html>
    `);
  });

  // Vite integration
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Cosc Server running on http://localhost:${PORT}`);
  });
}

startServer();
