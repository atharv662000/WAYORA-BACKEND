import type { Request, Response } from 'express';
import {
  AdminServiceError,
  approveDriverService,
  createAnnouncementService,
  getActivityLogsService,
  getAdminReportsService,
  getAdminStatusService,
  getDashboardService,
  getDriverDetailsService,
  getPlatformSettingsService,
  listAdminRidesService,
  listAdminUsersService,
  listAnnouncementsService,
  listDriversService,
  moderateUserService,
  reactivateDriverService,
  rejectDriverService,
  suspendDriverService,
  updateAdminRideStatusService,
  updatePlatformSettingsService,
} from './admin.service.js';
import {
  driverDecisionReasonSchema,
  listDriversQuerySchema,
  uuidSchema,
} from './admin.validation.js';

export async function getAdminStatus(req: Request, res: Response) {
  const adminId = req.authUser?.id;

  if (!adminId) {
    return res.status(401).json({
      status: 'error',
      message: 'Unauthorized.',
    });
  }

  const result = await getAdminStatusService(adminId);
  return res.status(200).json({
    status: 'success',
    data: result,
  });
}

export async function listDrivers(req: Request, res: Response) {
  const parsedQuery = listDriversQuerySchema.safeParse(req.query);
  if (!parsedQuery.success) {
    return res.status(400).json({
      status: 'error',
      message: 'Invalid driver status filter.',
      errors: parsedQuery.error.flatten(),
    });
  }

  const drivers = await listDriversService(parsedQuery.data.status);

  return res.status(200).json({
    status: 'success',
    count: drivers.length,
    drivers,
  });
}

export async function getDriverDetails(req: Request, res: Response) {
  const parsedId = uuidSchema.safeParse(req.params.id);
  if (!parsedId.success) {
    return res.status(400).json({
      status: 'error',
      message: 'Invalid driver ID.',
    });
  }

  try {
    const driver = await getDriverDetailsService(parsedId.data);

    return res.status(200).json({
      status: 'success',
      driver,
    });
  } catch (error) {
    if (error instanceof AdminServiceError) {
      return res.status(error.statusCode).json({
        status: 'error',
        message: error.message,
      });
    }
    throw error;
  }
}

export async function approveDriver(req: Request, res: Response) {
  const adminId = req.authUser?.id;
  if (!adminId) {
    return res.status(401).json({ status: 'error', message: 'Unauthorized.' });
  }

  const parsedId = uuidSchema.safeParse(req.params.id);
  if (!parsedId.success) {
    return res
      .status(400)
      .json({ status: 'error', message: 'Invalid driver ID.' });
  }

  try {
    const driver = await approveDriverService(parsedId.data, adminId);
    return res.status(200).json({
      status: 'success',
      message: 'Driver verified successfully.',
      driver,
    });
  } catch (error) {
    if (error instanceof AdminServiceError) {
      return res.status(error.statusCode).json({
        status: 'error',
        message: error.message,
      });
    }
    throw error;
  }
}

export async function rejectDriver(req: Request, res: Response) {
  const adminId = req.authUser?.id;
  if (!adminId) {
    return res.status(401).json({ status: 'error', message: 'Unauthorized.' });
  }

  const parsedId = uuidSchema.safeParse(req.params.id);
  if (!parsedId.success) {
    return res
      .status(400)
      .json({ status: 'error', message: 'Invalid driver ID.' });
  }

  const parsedBody = driverDecisionReasonSchema.safeParse(req.body ?? {});
  if (!parsedBody.success) {
    return res.status(400).json({
      status: 'error',
      message: 'Invalid rejection reason.',
      errors: parsedBody.error.flatten(),
    });
  }

  try {
    const driver = await rejectDriverService(
      parsedId.data,
      adminId,
      parsedBody.data.reason,
    );
    return res.status(200).json({
      status: 'success',
      message: 'Driver verification rejected.',
      driver,
    });
  } catch (error) {
    if (error instanceof AdminServiceError) {
      return res.status(error.statusCode).json({
        status: 'error',
        message: error.message,
      });
    }
    throw error;
  }
}

export async function suspendDriver(req: Request, res: Response) {
  const adminId = req.authUser?.id;
  if (!adminId) {
    return res.status(401).json({ status: 'error', message: 'Unauthorized.' });
  }

  const parsedId = uuidSchema.safeParse(req.params.id);
  if (!parsedId.success) {
    return res
      .status(400)
      .json({ status: 'error', message: 'Invalid driver ID.' });
  }

  const parsedBody = driverDecisionReasonSchema.safeParse(req.body ?? {});
  if (!parsedBody.success) {
    return res.status(400).json({
      status: 'error',
      message: 'Invalid suspension reason.',
      errors: parsedBody.error.flatten(),
    });
  }

  try {
    const driver = await suspendDriverService(
      parsedId.data,
      adminId,
      parsedBody.data.reason,
    );
    return res.status(200).json({
      status: 'success',
      message: 'Driver account suspended.',
      driver,
    });
  } catch (error) {
    if (error instanceof AdminServiceError) {
      return res.status(error.statusCode).json({
        status: 'error',
        message: error.message,
      });
    }
    throw error;
  }
}

export async function reactivateDriver(req: Request, res: Response) {
  const adminId = req.authUser?.id;
  if (!adminId) {
    return res.status(401).json({ status: 'error', message: 'Unauthorized.' });
  }

  const parsedId = uuidSchema.safeParse(req.params.id);
  if (!parsedId.success) {
    return res
      .status(400)
      .json({ status: 'error', message: 'Invalid driver ID.' });
  }

  try {
    const driver = await reactivateDriverService(parsedId.data, adminId);
    return res.status(200).json({
      status: 'success',
      message: 'Driver account reactivated and verified.',
      driver,
    });
  } catch (error) {
    if (error instanceof AdminServiceError) {
      return res.status(error.statusCode).json({
        status: 'error',
        message: error.message,
      });
    }
    throw error;
  }
}

export async function getDashboard(req: Request, res: Response) {
  const stats = await getDashboardService();
  return res.status(200).json({ status:'success', stats });
}

export async function listUsers(req: Request, res: Response) {
  const users = await listAdminUsersService();
  return res.status(200).json({ status:'success', users });
}

export async function moderateUser(req: Request, res: Response) {
  const actorId=req.authUser?.id;
  const parsed=uuidSchema.safeParse(req.params.id);
  if (!actorId) return res.status(401).json({status:'error',message:'Unauthorized.'});
  if (!parsed.success) return res.status(400).json({status:'error',message:'Invalid user ID.'});
  const active=req.body?.active === true;
  try {
    const user=await moderateUserService(actorId,parsed.data,active);
    return res.status(200).json({status:'success',user});
  } catch(error) {
    if(error instanceof AdminServiceError) return res.status(error.statusCode).json({status:'error',message:error.message});
    throw error;
  }
}

export async function listRides(req: Request, res: Response) {
  const rides=await listAdminRidesService();
  return res.status(200).json({status:'success',rides});
}

export async function updateRideStatus(req: Request, res: Response) {
  const actorId=req.authUser?.id;
  const id=uuidSchema.safeParse(req.params.id);
  const status=req.body?.status;
  if(!actorId) return res.status(401).json({status:'error',message:'Unauthorized.'});
  if(!id.success || !['scheduled','in_progress','completed','cancelled'].includes(status)) return res.status(400).json({status:'error',message:'Invalid ride status.'});
  try {
    const ride=await updateAdminRideStatusService(actorId,id.data,status);
    return res.status(200).json({status:'success',ride});
  } catch(error) {
    if(error instanceof AdminServiceError) return res.status(error.statusCode).json({status:'error',message:error.message});
    throw error;
  }
}

export async function listAnnouncements(req: Request,res:Response) {
  const announcements=await listAnnouncementsService();
  return res.status(200).json({status:'success',announcements});
}

export async function createAnnouncement(req:Request,res:Response) {
  const actorId=req.authUser?.id;
  if(!actorId) return res.status(401).json({status:'error',message:'Unauthorized.'});
  const body=req.body ?? {};
  if(typeof body.title!=='string'||body.title.trim().length<3||typeof body.message!=='string'||body.message.trim().length<3||!['all','driver','passenger'].includes(body.audience)) {
    return res.status(400).json({status:'error',message:'Invalid announcement.'});
  }
  const announcement=await createAnnouncementService(actorId,{title:body.title.trim(),message:body.message.trim(),audience:body.audience,published:body.published!==false});
  return res.status(201).json({status:'success',announcement});
}

export async function getSettings(req:Request,res:Response) {
  const settings=await getPlatformSettingsService();
  return res.status(200).json({status:'success',settings});
}

export async function updateSettings(req:Request,res:Response) {
  const actorId=req.authUser?.id;
  if(!actorId) return res.status(401).json({status:'error',message:'Unauthorized.'});
  if(!req.body || typeof req.body!=='object') return res.status(400).json({status:'error',message:'Invalid settings.'});
  const settings:Record<string,string>={};
  for(const [key,value] of Object.entries(req.body)) {
    if(typeof value==='boolean') settings[key]=String(value);
    else if(typeof value==='string') settings[key]=value;
  }
  const updated=await updatePlatformSettingsService(actorId,settings);
  return res.status(200).json({status:'success',settings:updated});
}

export async function getActivity(req:Request,res:Response) {
  const logs=await getActivityLogsService();
  return res.status(200).json({status:'success',logs});
}

export async function getReports(req:Request,res:Response) {
  const reports=await getAdminReportsService();
  return res.status(200).json({status:'success',reports});
}
