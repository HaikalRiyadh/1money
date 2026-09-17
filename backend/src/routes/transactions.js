const express = require('express');
const { getDb } = require('../database');

const router = express.Router();

// GET /api/transactions
router.get('/', (req, res) => {
  try {
    const { month } = req.query;
    const database = getDb();

    if (month) {
      const rows = database
        .prepare('SELECT * FROM transactions WHERE date LIKE ? ORDER BY date DESC, id DESC')
        .all(`${month}%`);
      return res.json(rows);
    }

    const rows = database
      .prepare('SELECT * FROM transactions ORDER BY date DESC, id DESC')
      .all();
    return res.json(rows);
  } catch (err) {
    console.error('Failed to get transactions:', err);
    return res.status(500).json({ error: 'Gagal mengambil data transaksi' });
  }
});

// POST /api/transactions
router.post('/', (req, res) => {
  try {
    const { type, amount, category, description = '', date } = req.body || {};

    if (!['INCOME', 'EXPENSE'].includes(type)) {
      return res.status(400).json({ error: 'type harus INCOME atau EXPENSE' });
    }
    if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ error: 'amount harus berupa angka positif' });
    }
    if (!category || typeof category !== 'string' || !category.trim()) {
      return res.status(400).json({ error: 'category wajib diisi' });
    }
    if (!date || typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ error: 'date wajib berformat YYYY-MM-DD' });
    }

    const database = getDb();
    const result = database
      .prepare(
        `INSERT INTO transactions (type, amount, category, description, date)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(type, amount, category.trim(), (description || '').trim(), date);

    const row = database
      .prepare('SELECT * FROM transactions WHERE id = ?')
      .get(result.lastInsertRowid);

    return res.status(201).json(row);
  } catch (err) {
    console.error('Failed to create transaction:', err);
    return res.status(500).json({ error: 'Gagal menambahkan transaksi' });
  }
});

// DELETE /api/transactions/:id
router.delete('/:id', (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'ID transaksi tidak valid' });
    }

    const database = getDb();
    const result = database.prepare('DELETE FROM transactions WHERE id = ?').run(id);

    if (result.changes === 0) {
      return res.status(404).json({ error: 'Transaksi tidak ditemukan' });
    }

    return res.json({ ok: true, id });
  } catch (err) {
    console.error('Failed to delete transaction:', err);
    return res.status(500).json({ error: 'Gagal menghapus transaksi' });
  }
});

// GET /api/transactions/summary
router.get('/summary', (req, res) => {
  try {
    const { month } = req.query;
    if (!month || typeof month !== 'string' || !/^\d{4}-\d{2}$/.test(month)) {
      return res.status(400).json({ error: 'month wajib berformat YYYY-MM' });
    }

    const database = getDb();
    const rows = database
      .prepare('SELECT type, amount FROM transactions WHERE date LIKE ?')
      .all(`${month}%`);

    let income = 0;
    let expense = 0;
    for (const row of rows) {
      if (row.type === 'INCOME') {
        income += row.amount;
      } else {
        expense += row.amount;
      }
    }

    return res.json({
      month,
      income,
      expense,
      balance: income - expense,
    });
  } catch (err) {
    console.error('Failed to get monthly summary:', err);
    return res.status(500).json({ error: 'Gagal memuat ringkasan bulanan' });
  }
});

module.exports = router;
