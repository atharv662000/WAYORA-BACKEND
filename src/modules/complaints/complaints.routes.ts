import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { allowRoles } from '../../middleware/role.middleware.js';
import { pool } from '../../config/db.js';

export const complaintRouter = Router();

complaintRouter.post('/', requireAuth, async (req,res) => {
  const subject=typeof req.body?.subject==='string'?req.body.subject.trim():'';
  const message=typeof req.body?.message==='string'?req.body.message.trim():'';
  const rideId=typeof req.body?.ride_id==='string'?req.body.ride_id:null;
  if(subject.length<3||message.length<5) return res.status(400).json({status:'error',message:'Valid subject and message are required.'});
  const result=await pool.query(
    `INSERT INTO complaints(user_id,ride_id,subject,message)
     VALUES($1,$2,$3,$4) RETURNING *`,
    [req.authUser!.id,rideId,subject,message],
  );
  return res.status(201).json({status:'success',complaint:result.rows[0]});
});

complaintRouter.get('/my', requireAuth, async (req,res) => {
  const result=await pool.query('SELECT * FROM complaints WHERE user_id=$1 ORDER BY created_at DESC',[req.authUser!.id]);
  return res.status(200).json({status:'success',complaints:result.rows});
});

complaintRouter.get('/', requireAuth, allowRoles('admin'), async (_req,res) => {
  const result=await pool.query('SELECT * FROM complaints ORDER BY created_at DESC');
  return res.status(200).json({status:'success',complaints:result.rows});
});

complaintRouter.patch('/:id/resolution', requireAuth, allowRoles('admin'), async (req,res) => {
  const status=req.body?.status;
  const resolution=typeof req.body?.resolution==='string'?req.body.resolution.trim():null;
  if(!['open','in_progress','resolved','closed'].includes(status)) return res.status(400).json({status:'error',message:'Invalid complaint status.'});
  const result=await pool.query(
    `UPDATE complaints SET status=$1,resolution=$2,resolved_by=CASE WHEN $1 IN ('resolved','closed') THEN $3 ELSE resolved_by END,
     resolved_at=CASE WHEN $1 IN ('resolved','closed') THEN NOW() ELSE resolved_at END
     WHERE id=$4 RETURNING *`,
    [status,resolution,req.authUser!.id,req.params.id],
  );
  if((result.rowCount??0)==0) return res.status(404).json({status:'error',message:'Complaint not found.'});
  return res.status(200).json({status:'success',complaint:result.rows[0]});
});
