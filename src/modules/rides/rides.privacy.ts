export function sanitizePublicRide<T extends Record<string, unknown>>(ride: T): Omit<T, 'driver_phone' | 'phone'> {
  const { driver_phone: _driverPhone, phone: _phone, ...safeRide } = ride;
  return safeRide;
}
