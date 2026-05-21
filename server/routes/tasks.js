const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../db');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// All task routes require authentication
router.use(authMiddleware);

/**
 * GET /
 * List the current user's tasks.
 * Supports query params: status, priority, search (title LIKE).
 * Ordered by created_at DESC.
 */
router.get('/', (req, res) => {
  try {
    const { status, priority, search } = req.query;
    const conditions = ['user_id = ?'];
    const params = [req.user.id];

    if (status) {
      conditions.push('status = ?');
      params.push(status);
    }

    if (priority) {
      conditions.push('priority = ?');
      params.push(priority);
    }

    if (search) {
      conditions.push('title LIKE ?');
      params.push(`%${search}%`);
    }

    const whereClause = conditions.join(' AND ');
    const query = `SELECT * FROM tasks WHERE ${whereClause} ORDER BY created_at DESC`;

    const tasks = db.prepare(query).all(...params);
    res.json({ tasks });
  } catch (err) {
    console.error('List tasks error:', err.message);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

/**
 * POST /
 * Create a new task for the current user.
 * Validates that title is required.
 */
router.post('/', (req, res) => {
  try {
    const { title, description, status, priority, due_date } = req.body;

    if (!title || title.trim().length === 0) {
      return res.status(400).json({ error: 'Title is required.' });
    }

    const id = uuidv4();
    const now = new Date().toISOString();

    const stmt = db.prepare(`
      INSERT INTO tasks (id, user_id, title, description, status, priority, due_date, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      id,
      req.user.id,
      title.trim(),
      description || '',
      status || 'todo',
      priority || 'medium',
      due_date || null,
      now,
      now
    );

    const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);

    // Broadcast task creation via WebSocket
    const broadcast = req.app.get('broadcast');
    if (broadcast) {
      broadcast(req.user.id, { type: 'task_created', task });
    }

    res.status(201).json({ task });
  } catch (err) {
    console.error('Create task error:', err.message);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

/**
 * PUT /:id
 * Update a task. Verifies ownership before updating.
 * Only updates provided fields.
 */
router.put('/:id', (req, res) => {
  try {
    const { id } = req.params;

    // Verify task exists and belongs to the current user
    const existingTask = db.prepare(
      'SELECT * FROM tasks WHERE id = ? AND user_id = ?'
    ).get(id, req.user.id);

    if (!existingTask) {
      return res.status(404).json({ error: 'Task not found.' });
    }

    const { title, description, status, priority, due_date } = req.body;
    const now = new Date().toISOString();

    // Build dynamic update — only update provided fields
    const updates = [];
    const params = [];

    if (title !== undefined) {
      if (title.trim().length === 0) {
        return res.status(400).json({ error: 'Title cannot be empty.' });
      }
      updates.push('title = ?');
      params.push(title.trim());
    }

    if (description !== undefined) {
      updates.push('description = ?');
      params.push(description);
    }

    if (status !== undefined) {
      updates.push('status = ?');
      params.push(status);
    }

    if (priority !== undefined) {
      updates.push('priority = ?');
      params.push(priority);
    }

    if (due_date !== undefined) {
      updates.push('due_date = ?');
      params.push(due_date);
    }

    // Always update updated_at
    updates.push('updated_at = ?');
    params.push(now);

    // Add the WHERE params
    params.push(id, req.user.id);

    const query = `UPDATE tasks SET ${updates.join(', ')} WHERE id = ? AND user_id = ?`;
    db.prepare(query).run(...params);

    const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);

    // Broadcast task update via WebSocket
    const broadcast = req.app.get('broadcast');
    if (broadcast) {
      broadcast(req.user.id, { type: 'task_updated', task });
    }

    res.json({ task });
  } catch (err) {
    console.error('Update task error:', err.message);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

/**
 * DELETE /:id
 * Delete a task. Verifies ownership before deleting.
 */
router.delete('/:id', (req, res) => {
  try {
    const { id } = req.params;

    // Verify task exists and belongs to the current user
    const existingTask = db.prepare(
      'SELECT * FROM tasks WHERE id = ? AND user_id = ?'
    ).get(id, req.user.id);

    if (!existingTask) {
      return res.status(404).json({ error: 'Task not found.' });
    }

    db.prepare('DELETE FROM tasks WHERE id = ? AND user_id = ?').run(id, req.user.id);

    // Broadcast task deletion via WebSocket
    const broadcast = req.app.get('broadcast');
    if (broadcast) {
      broadcast(req.user.id, { type: 'task_deleted', taskId: id });
    }

    res.json({ message: 'Task deleted' });
  } catch (err) {
    console.error('Delete task error:', err.message);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

module.exports = router;
