const express = require('express');
const { getDb, getLedgerTotals } = require('../database');
const { isValidMonth, isValidIsoDate } = require('../utils/dates');

const router = express.Router();

// GET /api/transactions
router.get('/', (req, res) => {
  try {
    const { month } = req.query;
    const database = getDb();

    if (month !== undefined) {
      if (!isValidMonth(month)) {
        return res.status(400).json({ error: 'month wajib berformat YYYY-MM' });
      }
      const rows = database
        .prepare(
          `SELECT t.*, g.name AS goalName
           FROM transactions t
           LEFT JOIN savings_goals g ON t.goalId = g.id
           WHERE t.date LIKE ?
           ORDER BY t.date DESC, t.id DESC`
        )
        .all(`${month}%`);
      return res.json(rows);
    }

    const rows = database
      .prepare(
        `SELECT t.*, g.name AS goalName
         FROM transactions t
         LEFT JOIN savings_goals g ON t.goalId = g.id
         ORDER BY t.date DESC, t.id DESC`
      )
      .all();
    return res.json(rows);
  } catch (err) {
    console.error('Failed to get transactions:', err);
    return res.status(500).json({ error: 'Gagal mengambil data transaksi' });
  }
});

// GET /api/transactions/summary
router.get('/summary', (req, res) => {
  try {
    const { month } = req.query;
    if (!isValidMonth(month)) {
      return res.status(400).json({ error: 'month wajib berformat YYYY-MM' });
    }

    const database = getDb();
    const row = database
      .prepare(
        `SELECT
           COALESCE(SUM(CASE WHEN type = 'INCOME' THEN amount ELSE 0 END), 0) AS income,
           COALESCE(SUM(CASE WHEN type IN ('EXPENSE', 'GOAL_SPEND') THEN amount ELSE 0 END), 0) AS expense
         FROM transactions
         WHERE date LIKE ?`
      )
      .get(`${month}%`);

    const income = row?.income ?? 0;
    const expense = row?.expense ?? 0;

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
    if (!isValidIsoDate(date)) {
      return res.status(400).json({ error: 'date wajib berformat YYYY-MM-DD yang valid' });
    }

    const database = getDb();
    const result = database
      .prepare(
        `INSERT INTO transactions (type, amount, category, description, date)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(type, amount, category.trim(), typeof description === 'string' ? description.trim() : '', date);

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
    const outcome = database.transaction(() => {
      const existing = database
        .prepare('SELECT * FROM transactions WHERE id = ?')
        .get(id);
      if (!existing) {
        return { status: 404, body: { error: 'Transaksi tidak ditemukan' } };
      }

      if (existing.goalId) {
        const goal = database
          .prepare('SELECT * FROM savings_goals WHERE id = ?')
          .get(existing.goalId);
        if (goal) {
          if (existing.type === 'GOAL_ALLOCATE') {
            database
              .prepare('UPDATE savings_goals SET saved = ? WHERE id = ?')
              .run(Math.max(0, goal.saved - existing.amount), goal.id);
          } else if (existing.type === 'GOAL_RELEASE') {
            const { availableBalance } = getLedgerTotals(database);
            if (existing.amount > availableBalance) {
              return {
                status: 400,
                body: { error: 'Saldo bebas tidak mencukupi untuk membatalkan penarikan ini' },
              };
            }
            database
              .prepare('UPDATE savings_goals SET saved = ? WHERE id = ?')
              .run(goal.saved + existing.amount, goal.id);
          } else if (existing.type === 'GOAL_SPEND') {
            database
              .prepare('UPDATE savings_goals SET saved = ? WHERE id = ?')
              .run(goal.saved + existing.amount, goal.id);
          }
        }
      }

      database.prepare('DELETE FROM transactions WHERE id = ?').run(id);
      return { status: 200, body: { ok: true, id } };
    })();

    return res.status(outcome.status).json(outcome.body);
  } catch (err) {
    console.error('Failed to delete transaction:', err);
    return res.status(500).json({ error: 'Gagal menghapus transaksi' });
  }
});

module.exports = router;
