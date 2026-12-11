import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { allowRoles } from '../../middleware/role.middleware.js';
import {
  approveDriver,
  createAnnouncement,
  getActivity,
  getAdminStatus,
  getDashboard,
  getDriverDetails,
  getReports,
  getSettings,
  listAnnouncements,
  listDrivers,
  listRides,
  listUsers,
  moderateUser,
  reactivateDriver,
  rejectDriver,
  suspendDriver,
  updateRideStatus,
  updateSettings,
} from './admin.controller.js';

export const adminRouter = Router();

adminRouter.get('/announcements/public', listAnnouncements);
adminRouter.get('/settings/public', getSettings);

adminRouter.use(requireAuth, allowRoles('admin'));

adminRouter.get('/status', getAdminStatus);
adminRouter.get('/drivers', listDrivers);
adminRouter.get('/drivers/:id', getDriverDetails);
adminRouter.patch('/drivers/:id/verify', approveDriver);
adminRouter.patch('/drivers/:id/reject', rejectDriver);
adminRouter.patch('/drivers/:id/suspend', suspendDriver);
adminRouter.patch('/drivers/:id/reactivate', reactivateDriver);
adminRouter.get('/dashboard', getDashboard);
adminRouter.get('/users', listUsers);
adminRouter.patch('/users/:id/moderate', moderateUser);
adminRouter.get('/rides', listRides);
adminRouter.patch('/rides/:id/status', updateRideStatus);
adminRouter.get('/announcements', listAnnouncements);
adminRouter.post('/announcements', createAnnouncement);
adminRouter.get('/settings', getSettings);
adminRouter.put('/settings', updateSettings);
adminRouter.get('/activity', getActivity);
adminRouter.get('/reports', getReports);
