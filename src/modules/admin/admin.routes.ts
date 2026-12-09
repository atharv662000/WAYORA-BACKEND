import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { allowRoles } from '../../middleware/role.middleware.js';
import { getAdminStatus } from './admin.controller.js';

export const adminRouter = Router();

adminRouter.use(requireAuth, allowRoles('admin'));
adminRouter.get('/status', getAdminStatus);
