import '../BN/backend/src/config/loadEnv.ts';
import express from 'express';
import cookieParser from 'cookie-parser';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import authRoutes from '../BN/backend/src/routes/authRoutes.ts';
import masterRoutes from '../BN/backend/src/routes/masterRoutes.ts';
import complaintRoutes from '../BN/backend/src/routes/complaintRoutes.ts';
import workflowRoutes from '../BN/backend/src/routes/workflowRoutes.ts';
import { ensureDemoDataSeeded } from '../BN/backend/src/db/seed.ts';
import { runEscalationCheck } from '../BN/backend/src/services/escalationService.ts';
import { validateJwtSecretConfig } from '../BN/backend/src/lib/crypto.ts';
import { isDemoModeEnabled } from '../BN/backend/src/config/constants.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env['PORT'] || 3000);
const isProduction = process.env['NODE_ENV'] === 'production';

function getLanIPv4(): string | null {
  const nets = os.networkInterfaces();
  const candidates: string[] = [];
  for (const [name, addrs] of Object.entries(nets)) {
    if (!addrs) continue;
    const isVirtual = /vEthernet|WSL|VirtualBox|VMware|Docker|Loopback/i.test(name);
    for (const addr of addrs) {
      if (addr.family === 'IPv4' && !addr.internal) {
        if (!isVirtual) return addr.address;
        candidates.push(addr.address);
      }
    }
  }
  return candidates[0] ?? null;
}

async function startServer() {
  // Fail fast in production if JWT_SECRET is missing, weak, or a placeholder.
  validateJwtSecretConfig();

  const app = express();
  app.set('trust proxy', 1);

  // Baseline security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(express.json({ limit: '8mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));
  app.use(cookieParser());

  // Handle malformed JSON request bodies with a clean JSON 400 response
  app.use((err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err instanceof SyntaxError && 'status' in err && (err as { status?: number }).status === 400 && 'body' in err) {
      res.status(400).json({ error: 'Invalid JSON request body.' });
      return;
    }
    next(err);
  });

  // Lazy DB seed trigger on incoming API traffic (non-production demo mode only)
  app.use('/api', async (req, _res, next) => {
    if (req.path === '/health' || !isDemoModeEnabled()) return next();
    try {
      await ensureDemoDataSeeded();
    } catch (err) {
      console.error('Seed middleware warning:', err);
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'gramakural-api' });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/masters', masterRoutes);
  app.use('/api', complaintRoutes);
  app.use('/api', workflowRoutes);

  // Safe JSON error fallback for API routes
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  const frontendDir = path.resolve(__dirname, 'frontend');

  if (!isProduction) {
    const vite = await createViteServer({
      root: frontendDir,
      configFile: path.join(frontendDir, 'vite.config.ts'),
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const frontendDistDir = path.join(frontendDir, 'dist');
    const distDir = fs.existsSync(frontendDistDir) ? frontendDistDir : path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', async () => {
    const localUrl = `http://localhost:${PORT}`;
    const lanIp = getLanIPv4();
    const networkUrl = lanIp ? `http://${lanIp}:${PORT}` : null;

    console.log(`\nGramaKural server listening:`);
    console.log(`  Local:   ${localUrl}`);
    if (networkUrl) {
      console.log(`  Network: ${networkUrl}`);
    }

    if (!isProduction && networkUrl) {
      try {
        const qrModule = await import('qrcode-terminal');
        const qrcode = qrModule.default ?? qrModule;
        console.log(`\nScan this QR code with your phone camera (same Wi-Fi) for mobile view:`);
        qrcode.generate(networkUrl, { small: true });
      } catch {
        // Optional dev helper; ignore if unavailable
      }
    }
  });

  // Periodic background escalation check every 15 minutes (after first boot delay)
  setInterval(() => {
    runEscalationCheck('SYSTEM').catch((err) => console.error('Scheduled escalation check warning:', err));
  }, 15 * 60 * 1000).unref();
}

startServer().catch((err) => {
  console.error('Failed to start GramaKural server:', err);
  process.exit(1);
});
