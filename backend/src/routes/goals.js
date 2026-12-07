const express = require('express');
const { getDb, getLedgerTotals } = require('../database');
const { isValidIsoDate, todayIso } = require('../utils/dates');

const router = express.Router();

function formatGoalCaption(kind, goalName, note) {
  const prefix =
    kind === 'ALLOCATE'
      ? `Sisihkan ke ${goalName}`
      : kind === 'RELEASE'
        ? `Tarik dari ${goalName}`
        : `Pakai ${goalName}`;
  const trimmedNote = typeof note === 'string' ? note.trim() : '';
  return trimmedNote ? `${prefix} · ${trimmedNote}` : prefix;
}

// GET /api/goals
router.get('/', (req, res) => {
  try {
    const database = getDb();
    const goals = database
      .prepare('SELECT * FROM savings_goals ORDER BY id ASC')
      .all();
    return res.json(goals);
  } catch (err) {
    console.error('Failed to fetch goals:', err);
    return res.status(500).json({ error: 'Gagal mengambil target tabungan' });
  }
});

// POST /api/goals
router.post('/', (req, res) => {
  try {
    const {
      name,
      target,
      initialSaved = 0,
      color = '#326b54',
    } = req.body || {};

    if (!name || typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ error: 'Nama target wajib diisi' });
    }
    if (typeof target !== 'number' || !Number.isFinite(target) || target <= 0) {
      return res.status(400).json({ error: 'Target nominal harus lebih besar dari 0' });
    }
    if (typeof initialSaved !== 'number' || !Number.isFinite(initialSaved) || initialSaved < 0) {
      return res.status(400).json({ error: 'Dana awal tidak boleh negatif' });
    }

    const safeColor = /^#[0-9a-f]{6}$/i.test(String(color || '')) ? color : '#326b54';
    const cleanName = name.trim();
    const database = getDb();

    const outcome = database.transaction(() => {
      if (initialSaved > 0) {
        const { availableBalance } = getLedgerTotals(database);
        if (initialSaved > availableBalance) {
          return {
            status: 400,
            body: { error: 'Saldo bebas tidak mencukupi untuk dana awal target ini' },
          };
        }
      }

      const result = database
        .prepare('INSERT INTO savings_goals (name, saved, target, color) VALUES (?, ?, ?, ?)')
        .run(cleanName, initialSaved, target, safeColor);
      const goalId = Number(result.lastInsertRowid);

      if (initialSaved > 0) {
        database
          .prepare(
            `INSERT INTO transactions (type, amount, category, description, date, goalId)
             VALUES ('GOAL_ALLOCATE', ?, 'Tabungan', ?, ?, ?)`
          )
          .run(initialSaved, `Alokasi awal ke ${cleanName}`, todayIso(), goalId);
      }

      const created = database
        .prepare('SELECT * FROM savings_goals WHERE id = ?')
        .get(goalId);
      return { status: 201, body: created };
    })();

    return res.status(outcome.status).json(outcome.body);
  } catch (err) {
    console.error('Failed to create goal:', err);
    return res.status(500).json({ error: 'Gagal membuat target tabungan' });
  }
});

// POST /api/goals/:id/mutate
router.post('/:id/mutate', (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'ID target tidak valid' });
    }

    const { kind, amount, category, description = '', date } = req.body || {};
    if (!['ALLOCATE', 'RELEASE', 'SPEND'].includes(kind)) {
      return res.status(400).json({ error: 'kind harus ALLOCATE, RELEASE, atau SPEND' });
    }
    if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ error: 'Nominal mutasi harus berupa angka positif' });
    }
    const txDate = date === undefined ? todayIso() : date;
    if (!isValidIsoDate(txDate)) {
      return res.status(400).json({ error: 'date wajib berformat YYYY-MM-DD' });
    }

    const database = getDb();
    const outcome = database.transaction(() => {
      const goal = database
        .prepare('SELECT * FROM savings_goals WHERE id = ?')
        .get(id);
      if (!goal) {
        return { status: 404, body: { error: 'Target tabungan tidak ditemukan' } };
      }

      if (kind === 'ALLOCATE') {
        const { availableBalance } = getLedgerTotals(database);
        if (amount > availableBalance) {
          return {
            status: 400,
            body: { error: 'Saldo bebas tidak mencukupi untuk disisihkan' },
          };
        }
        database
          .prepare('UPDATE savings_goals SET saved = ? WHERE id = ?')
          .run(goal.saved + amount, goal.id);
      } else {
        if (amount > goal.saved) {
          return {
            status: 400,
            body: { error: `Dana di ${goal.name} tidak mencukupi` },
          };
        }
        database
          .prepare('UPDATE savings_goals SET saved = ? WHERE id = ?')
          .run(goal.saved - amount, goal.id);
      }

      const txType =
        kind === 'ALLOCATE'
          ? 'GOAL_ALLOCATE'
          : kind === 'RELEASE'
            ? 'GOAL_RELEASE'
            : 'GOAL_SPEND';
      const txCategory =
        kind === 'SPEND' && typeof category === 'string' && category.trim()
          ? category.trim()
          : 'Tabungan';

      const txResult = database
        .prepare(
          `INSERT INTO transactions (type, amount, category, description, date, goalId)
           VALUES (?, ?, ?, ?, ?, ?)`
        )
        .run(
          txType,
          amount,
          txCategory,
          formatGoalCaption(kind, goal.name, description),
          txDate,
          goal.id
        );

      const updatedGoal = database
        .prepare('SELECT * FROM savings_goals WHERE id = ?')
        .get(goal.id);
      const createdTx = database
        .prepare('SELECT * FROM transactions WHERE id = ?')
        .get(txResult.lastInsertRowid);

      return { status: 201, body: { goal: updatedGoal, transaction: createdTx } };
    })();

    return res.status(outcome.status).json(outcome.body);
  } catch (err) {
    console.error('Failed to mutate goal:', err);
    return res.status(500).json({ error: 'Gagal memproses mutasi tabungan' });
  }
});

// DELETE /api/goals/:id
router.delete('/:id', (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'ID target tidak valid' });
    }

    const database = getDb();
    const outcome = database.transaction(() => {
      const goal = database
        .prepare('SELECT * FROM savings_goals WHERE id = ?')
        .get(id);
      if (!goal) {
        return { status: 404, body: { error: 'Target tabungan tidak ditemukan' } };
      }

      if (goal.saved > 0) {
        database
          .prepare(
            `INSERT INTO transactions (type, amount, category, description, date, goalId)
             VALUES ('GOAL_RELEASE', ?, 'Tabungan', ?, ?, NULL)`
          )
          .run(
            goal.saved,
            `Tutup target ${goal.name} (dana dikembalikan ke saldo)`,
            todayIso()
          );
      }

      database.prepare('DELETE FROM savings_goals WHERE id = ?').run(id);
      return { status: 200, body: { ok: true, id } };
    })();

    return res.status(outcome.status).json(outcome.body);
  } catch (err) {
    console.error('Failed to delete goal:', err);
    return res.status(500).json({ error: 'Gagal menghapus target tabungan' });
  }
});

module.exports = router;
