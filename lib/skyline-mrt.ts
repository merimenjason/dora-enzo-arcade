// Skyline Guardians: the MRT hop (docs/skyline-chapters.md, "Getting about"). One station per district, on its MRT
// entrance canopy. In Free Flight, landing on a station opens the ride card (a 'ride' event, phase 'open'); the page lists
// the stations visited so far (landed on, or flown over their district) and calls FreeFlight.rideTo(id); after a 3 s ride
// the hero stands on that station's pad, facing into its district ('arrive'). Taking off from the card cancels it. The
// engine only raises events and moves the hero; the card, the carriage window and the whoosh are the page's (packet U).
// Pure numbers, no DOM.
import { DISTRICTS, liveDistricts, type DistrictId, type Station } from './skyline-districts.js';

/** Free Flight has the MRT (station pads, canopies, the ride card): off until the page draws the card (packet U) and the
 *  scene the canopies (packet S); packet I turns it on. Tests turn it on per game with FreeOpts.mrt */
export const MRT_ON = false;
/** how long the ride takes, in ticks (60 a second) */
export const RIDE_T = 180;
/** the stations of the districts in play, in DISTRICTS order */
export const liveStations = (): Station[] => liveDistricts().flatMap((d) => (d.station ? [d.station] : []));
/** every station, ready or not, for planning and tests */
export const ALL_STATIONS: Station[] = DISTRICTS.flatMap((d) => (d.station ? [d.station] : []));
/** the station with a pad id, and the district it serves */
export const stationById = (id: string) => ALL_STATIONS.find((s) => s.id === id) ?? null;
export const districtOfStation = (id: string): DistrictId | null => DISTRICTS.find((d) => d.station?.id === id)?.id ?? null;
/** a station's canopy, solid like a small roof (the pad sits on it, y 4) */
export const stationSolid = (s: Station) => ({ k: 'box' as const, x0: s.x - 4, x1: s.x + 4, y0: 0, y1: s.y, z0: s.z - 4, z1: s.z + 4 });
/** where a ride ends: standing on the station's pad, facing into the district (the way its gate faces) */
export function arrival(id: string): { x: number; y: number; z: number; yaw: number } | null {
  const s = stationById(id), d = DISTRICTS.find((q) => q.station?.id === id); if (!s || !d) return null;
  return { x: s.x, y: s.y, z: s.z, yaw: d.gate[3] };
}
/** the rides on offer from a station: every other visited station that is in play */
export const rideChoices = (at: string, visited: string[]) => liveStations().filter((s) => s.id !== at && visited.includes(s.id)).map((s) => s.id);
/** a ride in progress: the card is up ('card', `to` null) or the train is moving ('ride', `t` ticks in) */
export interface Ride { phase: 'card' | 'ride'; at: string; to: string | null; t: number }
