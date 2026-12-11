export interface OrderedRouteStop {
  location_id: string;
  stop_order: number;
}

export function isValidBookingSegment(params: {
  startLocationId: string | null;
  endLocationId: string | null;
  middleStops: OrderedRouteStop[];
  pickupId: string;
  dropId: string;
}): boolean {
  const stops = [
    ...(params.startLocationId
      ? [{ locationId: params.startLocationId, sequence: 1 }]
      : []),
    ...params.middleStops.map((stop) => ({
      locationId: stop.location_id,
      sequence: stop.stop_order + 1,
    })),
    ...(params.endLocationId
      ? [
          {
            locationId: params.endLocationId,
            sequence:
              Math.max(0, ...params.middleStops.map((stop) => stop.stop_order)) +
              2,
          },
        ]
      : []),
  ];
  const pickupStops = stops.filter(
    (stop) => stop.locationId === params.pickupId,
  );
  const dropStops = stops.filter((stop) => stop.locationId === params.dropId);

  return (
    pickupStops.length === 1 &&
    dropStops.length === 1 &&
    pickupStops[0]!.sequence < dropStops[0]!.sequence
  );
}
