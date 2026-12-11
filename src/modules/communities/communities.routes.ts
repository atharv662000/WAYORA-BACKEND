import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { pool } from '../../config/db.js';

export const communityRouter = Router();

communityRouter.get('/', async (_req, res) => {
  const result = await pool.query(
    'SELECT id, name, description, active FROM communities WHERE active=true ORDER BY name',
  );
  res.status(200).json({ status:'success', communities:result.rows });
});

communityRouter.get('/memberships/me', requireAuth, async (req, res) => {
  const result = await pool.query(
    'SELECT community_id, user_id FROM community_memberships WHERE user_id=$1',
    [req.authUser!.id],
  );
  res.status(200).json({ status:'success', memberships:result.rows });
});

communityRouter.put('/:id/membership', requireAuth, async (req, res) => {
  const exists = await pool.query('SELECT id FROM communities WHERE id=$1 AND active=true', [req.params.id]);
  if ((exists.rowCount ?? 0)===0) return res.status(404).json({status:'error',message:'Community not found.'});
  if (req.body?.joined) {
    await pool.query(
      'INSERT INTO community_memberships(community_id,user_id) VALUES($1,$2) ON CONFLICT DO NOTHING',
      [req.params.id,req.authUser!.id],
    );
  } else {
    await pool.query(
      'DELETE FROM community_memberships WHERE community_id=$1 AND user_id=$2',
      [req.params.id,req.authUser!.id],
    );
  }
  return res.status(200).json({status:'success'});
});
