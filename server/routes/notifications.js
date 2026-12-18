const express = require('express');
const { all, get, run } = require('../db');
const { auth } = require('../middleware/auth');

const router = express.Router();

router.get('/me', auth, (req, res) => {
  const items = all(
    'SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 50',
    [req.user.id]
  ).map((row) => ({ ...row, is_read: Boolean(row.is_read) }));
  const unread = get(
    'SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND is_read = 0',
    [req.user.id]
  ).count;
  res.json({ items, unread });
});

router.put('/:id/read', auth, (req, res) => {
  const notification = get('SELECT * FROM notifications WHERE id = ? AND user_id = ?', [
    Number(req.params.id),
    req.user.id
  ]);
  if (!notification) return res.status(404).json({ message: 'Notification not found' });
  run('UPDATE notifications SET is_read = 1 WHERE id = ?', [notification.id]);
  res.json({ message: 'Notification marked as read' });
});

router.put('/read-all', auth, (req, res) => {
  const result = run('UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0', [req.user.id]);
  res.json({ message: 'All notifications marked as read', count: result.changes });
});

router.delete('/:id', auth, (req, res) => {
  const result = run('DELETE FROM notifications WHERE id = ? AND user_id = ?', [
    Number(req.params.id),
    req.user.id
  ]);
  if (result.changes === 0) return res.status(404).json({ message: 'Notification not found' });
  res.json({ message: 'Notification deleted' });
});

module.exports = router;