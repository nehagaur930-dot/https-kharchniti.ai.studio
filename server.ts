import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Readable } from 'node:stream';
import type { ReadableStream as NodeWebReadableStream } from 'node:stream/web';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

const VALID_CATEGORIES = [
  'Food',
  'Travel',
  'Shopping',
  'Bills',
  'Health',
  'Entertainment',
  'Other',
] as const;

const VALID_PAYMENT_MODES = ['UPI', 'Cash', 'Card', 'Bank'] as const;

type Category = (typeof VALID_CATEGORIES)[number];
type PaymentMode = (typeof VALID_PAYMENT_MODES)[number];

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

function formatGeminiError(error: unknown): { status: number; message: string } {
  const errObj = error as { status?: number; message?: string; code?: string } | null;
  const rawMessage = errObj?.message || 'Unexpected service error.';
  const status = typeof errObj?.status === 'number' ? errObj.status : 500;

  if (!process.env.GEMINI_API_KEY) {
    return {
      status: 503,
      message: 'Smart entry is temporarily unavailable right now. Please add your expense manually.',
    };
  }
  if (rawMessage.includes('API_KEY_INVALID') || (status === 400 && rawMessage.toLowerCase().includes('api key'))) {
    return {
      status: 400,
      message: 'The smart entry service configuration needs attention. Please enter details manually.',
    };
  }
  if (rawMessage.includes('PERMISSION_DENIED') || status === 403) {
    return {
      status: 403,
      message: 'Smart entry service access was declined. Please enter details manually.',
    };
  }
  if (rawMessage.includes('RESOURCE_EXHAUSTED') || status === 429) {
    return {
      status: 429,
      message: 'Too many requests right now. Please wait a moment and try again.',
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: 'Could not reach the service right now. Please try again in a moment.',
  };
}

async function runWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let attempt = 0;
  let lastError: unknown;
  while (attempt <= maxRetries) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const errObj = err as { status?: number } | null;
      const retryable = errObj?.status === 503 || errObj?.status === 500;
      if (!retryable || attempt === maxRetries) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 400 * (attempt + 1)));
      attempt += 1;
    }
  }
  throw lastError;
}

const app = express();
app.use(express.json({ limit: '1mb' }));

const ALLOWED_API_ORIGINS = new Set([
  'https://localhost',
  'http://localhost',
  'capacitor://localhost',
  'https://https-kharchniti-ai-studio.onrender.com',
  'https://kharchaniti.ai.studio',
]);

app.use('/api', (req: Request, res: Response, next) => {
  const origin = req.get('origin');
  if (origin && ALLOWED_API_ORIGINS.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  }
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

/**
 * POST /api/ai/parse-expense
 * Parses a natural-language English or Hinglish expense note into structured fields.
 */
app.post('/api/ai/parse-expense', async (req: Request, res: Response) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      const formatted = formatGeminiError(new Error('Missing GEMINI_API_KEY'));
      res.status(formatted.status).json({ error: formatted.message });
      return;
    }

    const body = req.body as { text?: unknown; currentLocalDateTime?: unknown } | undefined;
    const text = typeof body?.text === 'string' ? body.text.trim() : '';
    const currentLocalDateTime =
      typeof body?.currentLocalDateTime === 'string' && body.currentLocalDateTime.trim()
        ? body.currentLocalDateTime.trim()
        : new Date().toISOString().slice(0, 16);

    if (!text) {
      res.status(400).json({ error: 'Please enter an expense description to parse.' });
      return;
    }
    if (text.length > 280) {
      res.status(400).json({ error: 'Expense description must be 280 characters or fewer.' });
      return;
    }

    const interaction = await runWithRetry(() =>
      ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction: `You are KharchNiti's expense parser for Indian everyday users.
Parse a short natural-language expense written in English, Hindi (Latin script), or Hinglish into structured JSON.
Reference current local date & time: ${currentLocalDateTime}.

Rules:
- amount: Positive number in INR (₹). Understand suffixes like "k" (e.g. "2k" = 2000), "rupees", "rs", "₹", "buck". If multiple items with prices are mentioned, sum them. If no valid amount exists, return 0.
- category: Must be EXACTLY one of: Food, Travel, Shopping, Bills, Health, Entertainment, Other.
  - Examples: chai, samosa, dinner, lunch, swiggy, zomato, sabzi, groceries, milk, paneer, restaurant -> Food
  - Examples: auto, kiraya, metro, uber, ola, rapido, petrol, diesel, bus, train, flight, cab, rickshaw -> Travel
  - Examples: shirt, shoes, amazon, flipkart, myntra, kapde, bag, gift, watch -> Shopping
  - Examples: bijli, electricity, wifi, broadband, recharge, rent, gas, cylinder, water bill, EMI, subscription -> Bills
  - Examples: medicine, dawai, doctor, pharmacy, checkup, gym, protein -> Health
  - Examples: movie, netflix, concert, bowling, game, cinema, outing -> Entertainment
- paymentMode: Must be EXACTLY one of: UPI, Cash, Card, Bank.
  - Map gpay, google pay, phonepe, paytm, bhim, upi, qr -> UPI
  - Map cash, nagad, hath -> Cash
  - Map card, credit, debit, visa, mastercard -> Card
  - Map bank, netbanking, neft, imps, transfer, account -> Bank
  - Default to "UPI" if not explicitly mentioned.
- note: Clean, short 2-6 word summary in natural English (capitalize first letter). Keep familiar Indian terms like "Chai & samosa" or "Auto kiraya" naturally.
- dateTime: ISO local datetime "YYYY-MM-DDTHH:mm". Adjust date if user says "yesterday" / "kal" (previous day), "parso" (2 days ago), "morning"/"subah" (09:00), "afternoon"/"dopahar" (13:30), "evening"/"shaam" (18:30), "night"/"raat" (21:00). Otherwise use the reference current local date & time.
- summary: One short sentence explaining what was extracted.`,
        input: text,
        generation_config: { thinking_level: 'minimal' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              amount: { type: 'number' },
              category: { type: 'string', enum: [...VALID_CATEGORIES] },
              paymentMode: { type: 'string', enum: [...VALID_PAYMENT_MODES] },
              note: { type: 'string' },
              dateTime: { type: 'string' },
              summary: { type: 'string' },
            },
            required: ['amount', 'category', 'paymentMode', 'note', 'dateTime', 'summary'],
          },
        },
      }),
    );

    const raw = interaction.output_text?.trim();
    if (!raw) {
      res.status(502).json({ error: 'Could not understand this entry. Please try rephrasing.' });
      return;
    }

    const parsed = JSON.parse(raw) as {
      amount?: unknown;
      category?: unknown;
      paymentMode?: unknown;
      note?: unknown;
      dateTime?: unknown;
      summary?: unknown;
    };

    const amount = Number(parsed.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      res.status(422).json({
        error: 'Could not detect a valid expense amount. Try something like "Paid 150 for chai via UPI".',
      });
      return;
    }

    const category: Category = VALID_CATEGORIES.includes(parsed.category as Category)
      ? (parsed.category as Category)
      : 'Other';
    const paymentMode: PaymentMode = VALID_PAYMENT_MODES.includes(parsed.paymentMode as PaymentMode)
      ? (parsed.paymentMode as PaymentMode)
      : 'UPI';
    const note = typeof parsed.note === 'string' && parsed.note.trim()
      ? parsed.note.trim().slice(0, 120)
      : text.slice(0, 60);
    const dateTime =
      typeof parsed.dateTime === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(parsed.dateTime)
        ? parsed.dateTime.slice(0, 16)
        : currentLocalDateTime.slice(0, 16);
    const summary = typeof parsed.summary === 'string' ? parsed.summary.trim().slice(0, 160) : '';

    res.json({
      amount: Math.round(amount * 100) / 100,
      category,
      paymentMode,
      note,
      dateTime,
      summary,
    });
  } catch (err) {
    console.error('Error in /api/ai/parse-expense:', err);
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

/**
 * POST /api/ai/insights
 * Generates concise, actionable spending insights from aggregated user expense data.
 */
app.post('/api/ai/insights', async (req: Request, res: Response) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      const formatted = formatGeminiError(new Error('Missing GEMINI_API_KEY'));
      res.status(formatted.status).json({ error: formatted.message });
      return;
    }

    const summary = req.body as {
      monthlyBudget?: unknown;
      monthTotal?: unknown;
      todayTotal?: unknown;
      weekTotal?: unknown;
      prevWeekTotal?: unknown;
      dailyAverage?: unknown;
      daysElapsed?: unknown;
      daysRemaining?: unknown;
      expenseCount?: unknown;
      categoryBreakdown?: unknown;
      paymentBreakdown?: unknown;
      topExpenses?: unknown;
    } | undefined;

    if (!summary || typeof summary.monthTotal !== 'number' || Number(summary.expenseCount) === 0) {
      res.status(400).json({ error: 'Add at least one expense before generating insights.' });
      return;
    }

    const interaction = await runWithRetry(() =>
      ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction: `You are a calm, practical personal finance assistant inside KharchNiti (an Indian daily expense tracker in INR ₹).
Analyze the user's aggregated spending summary and return 4 concise, genuinely helpful, data-grounded insights.

Rules:
- Use Indian Rupee formatting (₹) with whole numbers where appropriate.
- Ground EVERY number in the provided summary—never invent numbers or percentages.
- Avoid generic fluff, hype, exclamation marks, or lecturing tone. Keep each insight crisp and actionable (1-2 short sentences).
- Include a mix of: budget pace observation, top category insight, week-over-week or daily average note, and one practical money-saving suggestion tailored to the categories present.
- tone must be one of: "positive", "info", "warning".
- title must be 3-6 words in natural title case.`,
        input: JSON.stringify(summary),
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              headline: { type: 'string' },
              insights: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    title: { type: 'string' },
                    detail: { type: 'string' },
                    action: { type: 'string' },
                    tone: { type: 'string', enum: ['positive', 'info', 'warning'] },
                  },
                  required: ['title', 'detail', 'action', 'tone'],
                },
              },
            },
            required: ['headline', 'insights'],
          },
        },
      }),
    );

    const raw = interaction.output_text?.trim();
    if (!raw) {
      res.status(502).json({ error: 'Could not generate insights right now. Please try again.' });
      return;
    }

    const parsed = JSON.parse(raw) as {
      headline?: unknown;
      insights?: Array<{
        title?: unknown;
        detail?: unknown;
        action?: unknown;
        tone?: unknown;
      }>;
    };

    const insights = Array.isArray(parsed.insights)
      ? parsed.insights
          .filter((item) => item && typeof item.title === 'string' && typeof item.detail === 'string')
          .slice(0, 5)
          .map((item) => ({
            title: String(item.title).trim(),
            detail: String(item.detail).trim(),
            action: typeof item.action === 'string' ? item.action.trim() : '',
            tone: item.tone === 'positive' || item.tone === 'warning' ? item.tone : 'info',
          }))
      : [];

    res.json({
      headline: typeof parsed.headline === 'string' ? parsed.headline.trim() : 'Your spending snapshot',
      insights,
      generatedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error('Error in /api/ai/insights:', err);
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

function resolvePublicOrigin(req: Request): string {
  const envUrl = process.env.APP_URL?.trim();
  if (envUrl && /^https?:\/\/[^/\s]+/i.test(envUrl) && !envUrl.includes('MY_APP_URL')) {
    return envUrl.replace(/\/+$/, '');
  }
  const forwardedProto = req.get('x-forwarded-proto')?.split(',')[0]?.trim();
  const proto = forwardedProto === 'http' || forwardedProto === 'https' ? forwardedProto : req.protocol || 'https';
  const rawHost = req.get('x-forwarded-host')?.split(',')[0]?.trim() || req.get('host') || `localhost:${PORT}`;
  const safeHost = rawHost.replace(/[^a-zA-Z0-9.:-]/g, '');
  return `${proto}://${safeHost}`;
}

function escapeXmlAndHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function injectAbsoluteSeoUrls(html: string, origin: string, canonicalPath: string): string {
  const canonicalUrl = `${origin}${canonicalPath}`;
  return html
    .replaceAll('content="/og-card.png"', `content="${origin}/og-card.png"`)
    .replaceAll('content="/pwa-512x512.png"', `content="${origin}/pwa-512x512.png"`)
    .replaceAll('"url": "/"', `"url": "${origin}/"`)
    .replaceAll('"url": "/download"', `"url": "${origin}/download"`)
    .replaceAll('"url": "/pwa-512x512.png"', `"url": "${origin}/pwa-512x512.png"`)
    .replaceAll('"image": "/pwa-512x512.png"', `"image": "${origin}/pwa-512x512.png"`)
    .replaceAll('"/screenshot-1-dashboard.png"', `"${origin}/screenshot-1-dashboard.png"`)
    .replaceAll('"/screenshot-2-udhaar.png"', `"${origin}/screenshot-2-udhaar.png"`)
    .replaceAll('"/screenshot-3-bills.png"', `"${origin}/screenshot-3-bills.png"`)
    .replaceAll('"downloadUrl": "/download/kharchniti.apk"', `"downloadUrl": "${origin}/download/kharchniti.apk"`)
    .replace(
      '</head>',
      `    <link rel="canonical" href="${canonicalUrl}" />\n    <meta property="og:url" content="${canonicalUrl}" />\n  </head>`,
    );
}

app.get('/robots.txt', (req: Request, res: Response) => {
  const origin = resolvePublicOrigin(req);
  res
    .type('text/plain')
    .send(`User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${origin}/sitemap.xml\n`);
});

app.get('/sitemap.xml', (req: Request, res: Response) => {
  const origin = escapeXmlAndHtmlAttr(resolvePublicOrigin(req));
  const today = new Date().toISOString().slice(0, 10);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
  <url>
    <loc>${origin}/</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
    <image:image>
      <image:loc>${origin}/pwa-512x512.png</image:loc>
      <image:title>KharchNiti Logo</image:title>
      <image:caption>KharchNiti (KharchaNiti / Kharch Niti) Finance App Logo</image:caption>
    </image:image>
    <image:image>
      <image:loc>${origin}/og-card.png</image:loc>
      <image:title>KharchNiti Finance App</image:title>
    </image:image>
  </url>
  <url>
    <loc>${origin}/download</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.9</priority>
    <image:image>
      <image:loc>${origin}/pwa-512x512.png</image:loc>
      <image:title>KharchNiti Android App Icon</image:title>
      <image:caption>Official KharchNiti (KharchaNiti / Kharch Niti) App Logo</image:caption>
    </image:image>
    <image:image>
      <image:loc>${origin}/feature-graphic-1024x500.png</image:loc>
      <image:title>KharchNiti Feature Banner</image:title>
    </image:image>
    <image:image>
      <image:loc>${origin}/screenshot-1-dashboard.png</image:loc>
      <image:title>KharchNiti Dashboard &amp; Safe-to-Spend Streak</image:title>
    </image:image>
    <image:image>
      <image:loc>${origin}/screenshot-2-udhaar.png</image:loc>
      <image:title>KharchNiti Udhaar &amp; Group Bill Split</image:title>
    </image:image>
    <image:image>
      <image:loc>${origin}/screenshot-3-bills.png</image:loc>
      <image:title>KharchNiti Fixed Monthly Bills Planner</image:title>
    </image:image>
  </url>
  <url>
    <loc>${origin}/privacy.html</loc>
    <lastmod>${today}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.3</priority>
  </url>
</urlset>
`;
  res.type('application/xml').send(xml);
});

app.get(['/download', '/download.html'], (req: Request, res: Response) => {
  const candidates = [
    path.resolve(__dirname, 'dist', 'download.html'),
    path.resolve(__dirname, 'public', 'download.html'),
  ];
  const filePath = candidates.find((p) => fs.existsSync(p));
  if (!filePath) {
    res.status(404).send('Download page not found.');
    return;
  }
  const origin = escapeXmlAndHtmlAttr(resolvePublicOrigin(req));
  const rawHtml = fs.readFileSync(filePath, 'utf8');
  const injected = injectAbsoluteSeoUrls(rawHtml, origin, '/download');
  res.setHeader('Cache-Control', 'no-cache');
  res.type('html').send(injected);
});

app.get('/.well-known/assetlinks.json', (_req: Request, res: Response) => {
  const candidates = [
    path.resolve(__dirname, 'dist', '.well-known', 'assetlinks.json'),
    path.resolve(__dirname, 'public', '.well-known', 'assetlinks.json'),
  ];
  const filePath = candidates.find((p) => fs.existsSync(p));
  if (!filePath) {
    res.status(404).json({ error: 'assetlinks.json not found' });
    return;
  }
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.sendFile(filePath, { dotfiles: 'allow' });
});

const STANDALONE_APK_RELEASE_URL =
  'https://github.com/nehagaur930-dot/https-kharchniti.ai.studio/releases/latest/download/KharchNiti.apk';

app.get('/download/kharchniti.apk', async (_req: Request, res: Response) => {
  // Try streaming the latest standalone (no-Chrome) APK from GitHub Releases directly
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const upstream = await fetch(STANDALONE_APK_RELEASE_URL, {
        redirect: 'follow',
        signal: controller.signal,
        headers: { 'User-Agent': 'KharchNiti-Server/1.0' },
      });
      const ct = upstream.headers.get('content-type') || '';
      if (upstream.ok && upstream.body && !ct.includes('text/html')) {
        res.setHeader('Content-Type', 'application/vnd.android.package-archive');
        res.setHeader('Content-Disposition', 'attachment; filename="KharchNiti.apk"');
        res.setHeader('Cache-Control', 'no-cache');
        const len = upstream.headers.get('content-length');
        if (len) res.setHeader('Content-Length', len);
        Readable.fromWeb(upstream.body as unknown as NodeWebReadableStream).pipe(res);
        return;
      }
    } finally {
      clearTimeout(timeout);
    }
  } catch {
    // Fall back to local bundled APK if release has not been built yet
  }

  const candidates = [
    path.resolve(__dirname, 'dist', 'KharchNiti.apk'),
    path.resolve(__dirname, 'public', 'KharchNiti.apk'),
  ];
  const filePath = candidates.find((p) => fs.existsSync(p));
  if (!filePath) {
    res.status(404).send('APK file not found.');
    return;
  }
  res.setHeader('Content-Type', 'application/vnd.android.package-archive');
  res.setHeader('Content-Disposition', 'attachment; filename="KharchNiti.apk"');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.sendFile(filePath);
});

app.get('/download/feature-graphic.png', (_req: Request, res: Response) => {
  const candidates = [
    path.resolve(__dirname, 'public', 'feature-graphic-1024x500.png'),
    path.resolve(__dirname, 'dist', 'feature-graphic-1024x500.png'),
  ];
  const filePath = candidates.find((p) => fs.existsSync(p));
  if (!filePath) {
    res.status(404).send('Feature image not found.');
    return;
  }
  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Content-Disposition', 'attachment; filename="kharchniti-feature-1024x500.png"');
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(filePath);
});

const SCREENSHOT_FILES: Record<string, string> = {
  '1': 'screenshot-1-dashboard.png',
  '2': 'screenshot-2-udhaar.png',
  '3': 'screenshot-3-bills.png',
};

app.get('/download/screenshot-:num.png', (req: Request, res: Response) => {
  const filename = SCREENSHOT_FILES[String(req.params.num)];
  if (!filename) {
    res.status(404).send('Screenshot not found.');
    return;
  }
  const candidates = [
    path.resolve(__dirname, 'public', filename),
    path.resolve(__dirname, 'dist', filename),
  ];
  const filePath = candidates.find((p) => fs.existsSync(p));
  if (!filePath) {
    res.status(404).send('Screenshot file not found.');
    return;
  }
  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(filePath);
});

async function startServer() {
  const isProduction =
    process.env.NODE_ENV === 'production' || process.env.RENDER === 'true';

  if (!isProduction) {
    const swKillScript = `self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',(e)=>{e.waitUntil((async()=>{try{const keys=await caches.keys();await Promise.all(keys.map((k)=>caches.delete(k)));}catch{}try{await self.registration.unregister();}catch{}const clients=await self.clients.matchAll({type:'window'});for(const c of clients){c.navigate(c.url);}})());});`;
    app.get(['/dev-sw.js', '/sw.js'], (_req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.type('application/javascript').send(swKillScript);
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    const indexHtmlPath = path.join(distPath, 'index.html');
    if (fs.existsSync(distPath)) {
      app.use(
        express.static(distPath, {
          index: false,
          setHeaders: (res, filePath) => {
            if (filePath.endsWith('.apk')) {
              res.setHeader('Content-Type', 'application/vnd.android.package-archive');
              res.setHeader('Content-Disposition', 'attachment; filename="KharchNiti.apk"');
            }
            if (filePath.endsWith('.webmanifest')) {
              res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
            }
            if (
              filePath.endsWith('sw.js') ||
              filePath.endsWith('registerSW.js') ||
              filePath.endsWith('index.html') ||
              filePath.endsWith('manifest.webmanifest')
            ) {
              res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
            }
          },
        }),
      );
      app.get('*', (req: Request, res: Response) => {
        if (req.path.startsWith('/assets/')) {
          res.status(404).end();
          return;
        }
        if (!fs.existsSync(indexHtmlPath)) {
          res.status(404).send('App build not found.');
          return;
        }
        const origin = escapeXmlAndHtmlAttr(resolvePublicOrigin(req));
        const baseHtml = fs.readFileSync(indexHtmlPath, 'utf8');
        const injected = injectAbsoluteSeoUrls(baseHtml, origin, '/');
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.type('html').send(injected);
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KharchNiti server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
