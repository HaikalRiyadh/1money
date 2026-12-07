const express = require('express');
const cors = require('cors');
const os = require('os');
const { initDB, closeDb, getDb, getLedgerTotals } = require('./database');
const transactionsRouter = require('./routes/transactions');
const goalsRouter = require('./routes/goals');

const DEFAULT_PORT = Number(process.env.PORT) || 5000;

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function createApp(port = DEFAULT_PORT) {
  const app = express();

  app.use(cors());
  app.use(express.json());

  // Log setiap request masuk agar terlihat real-time di terminal
  app.use((req, res, next) => {
    const time = new Date().toLocaleTimeString();
    console.log(`[${time}] ${req.method} ${req.originalUrl}`);
    if (req.method === 'POST') {
      console.log('   Data masuk dari klien:', JSON.stringify(req.body));
    }
    next();
  });

  // Web Viewer sederhana di root agar data di SQLite 1money.db bisa dilihat langsung lewat browser
  app.get('/', (req, res) => {
    try {
      const database = getDb();
      const rows = database
        .prepare('SELECT * FROM transactions ORDER BY date DESC, id DESC')
        .all();
      const goals = database
        .prepare('SELECT * FROM savings_goals ORDER BY id ASC')
        .all();
      const totals = getLedgerTotals(database);

      const badgeForType = (type) => {
        if (type === 'INCOME') return { label: 'INCOME', style: 'background: #dcfce7; color: #15803d' };
        if (type === 'GOAL_ALLOCATE') return { label: 'TERKUNCI', style: 'background: #fef3c7; color: #b45309' };
        if (type === 'GOAL_RELEASE') return { label: 'DITARIK', style: 'background: #dbeafe; color: #1d4ed8' };
        if (type === 'GOAL_SPEND') return { label: 'PAKAI TABUNGAN', style: 'background: #ffe4e6; color: #be123c' };
        return { label: 'EXPENSE', style: 'background: #fee2e2; color: #b91c1c' };
      };

      const rowsHtml = rows.length === 0
        ? `<tr><td colspan="6" style="text-align:center; padding: 24px; color: #888;">Belum ada transaksi di database 1money.db. Input dari aplikasi HP untuk menambahkan transaksi.</td></tr>`
        : rows.map(r => {
          const badge = badgeForType(r.type);
          return `
        <tr style="border-bottom: 1px solid #e2e8f0;">
          <td style="padding: 10px 14px;">#${escapeHtml(r.id)}</td>
          <td style="padding: 10px 14px;">
            <span style="display:inline-block; padding: 3px 8px; border-radius: 6px; font-weight: bold; font-size: 12px; ${badge.style};">
              ${badge.label}
            </span>
          </td>
          <td style="padding: 10px 14px; font-weight: bold;">Rp ${escapeHtml(Number(r.amount).toLocaleString('id-ID'))}</td>
          <td style="padding: 10px 14px;">${escapeHtml(r.category)}</td>
          <td style="padding: 10px 14px; color: #475569;">${escapeHtml(r.description || '-')}</td>
          <td style="padding: 10px 14px; color: #64748b;">${escapeHtml(r.date)}</td>
        </tr>
      `;
        }).join('');

      const goalsSummaryHtml = goals.length === 0
        ? ''
        : `<p style="margin: 6px 0 0 0; color: #326b54; font-size: 13px;">Savings Goals: ${goals.map(g => `${escapeHtml(g.name)} (Rp ${escapeHtml(Number(g.saved).toLocaleString('id-ID'))} / Rp ${escapeHtml(Number(g.target).toLocaleString('id-ID'))})`).join(' · ')}</p>`;

      res.send(`
      <!DOCTYPE html>
      <html lang="id">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>1Money - Database SQLite Viewer</title>
        <meta http-equiv="refresh" content="5">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #f8fafc; margin: 0; padding: 30px; color: #1e293b; }
          .container { max-width: 900px; margin: 0 auto; background: #fff; border-radius: 14px; box-shadow: 0 4px 20px rgba(0,0,0,0.06); padding: 24px 30px; }
          .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #f1f5f9; padding-bottom: 16px; margin-bottom: 20px; }
          .badge { background: #dbeafe; color: #1e40af; padding: 6px 12px; border-radius: 20px; font-size: 13px; font-weight: 600; }
          table { width: 100%; border-collapse: collapse; text-align: left; }
          th { background: #f1f5f9; padding: 12px 14px; font-size: 13px; color: #475569; text-transform: uppercase; letter-spacing: 0.5px; }
          .refresh-hint { font-size: 12px; color: #94a3b8; margin-top: 16px; text-align: right; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <div>
              <h1 style="margin: 0; font-size: 22px;">📊 Isi Database SQLite (backend/database/1money.db)</h1>
              <p style="margin: 6px 0 0 0; color: #64748b; font-size: 14px;">Total: <b>${rows.length}</b> transaksi · Saldo Bebas: <b>Rp ${escapeHtml(Number(totals.availableBalance).toLocaleString('id-ID'))}</b> (Kas: Rp ${escapeHtml(Number(totals.totalCash).toLocaleString('id-ID'))} · Terkunci: Rp ${escapeHtml(Number(totals.totalAllocated).toLocaleString('id-ID'))})</p>
              ${goalsSummaryHtml}
            </div>
            <span class="badge">● Server Aktif (Port ${escapeHtml(port)})</span>
          </div>

          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Tipe</th>
                <th>Nominal</th>
                <th>Kategori</th>
                <th>Deskripsi</th>
                <th>Tanggal</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
            </tbody>
          </table>

          <div class="refresh-hint">Halaman ini otomatis me-refresh setiap 5 detik</div>
        </div>
      </body>
      </html>
    `);
    } catch (err) {
      console.error('Database viewer error:', err);
      res.status(500).send('Error reading database.');
    }
  });

  // API Routes
  app.use('/api/transactions', transactionsRouter);
  app.use('/api/goals', goalsRouter);

  // Health check
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', serverTime: new Date().toISOString() });
  });

  // Unknown /api/* routes return JSON 404
  app.use('/api', (req, res) => {
    res.status(404).json({ error: 'Endpoint API tidak ditemukan' });
  });

  // Handle malformed JSON payloads cleanly
  app.use((err, req, res, next) => {
    if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
      return res.status(400).json({ error: 'Format JSON tidak valid' });
    }
    return next(err);
  });

  return app;
}

function getLocalIp() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return 'localhost';
}

// Start server on all network interfaces for mobile access
function start(port = DEFAULT_PORT) {
  initDB();
  const app = createApp(port);
  const server = app.listen(port, '0.0.0.0', () => {
    const localIp = getLocalIp();
    console.log(`Server running on http://0.0.0.0:${port}`);
    console.log(`Web viewer: http://localhost:${port}`);
    console.log(`Access from mobile: http://${localIp}:${port}`);
  });

  const shutdown = () => {
    console.log('\nShutting down server gracefully...');
    server.close(() => {
      closeDb();
      console.log('Database connection closed. Process terminated.');
      process.exit(0);
    });
  };

  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
  return server;
}

if (require.main === module) {
  start();
}

module.exports = { createApp };