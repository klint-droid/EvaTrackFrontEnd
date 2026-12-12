// Geographic bounds and zoom limits keeping EvaTrack maps focused within Cebu
export const CEBU_DEFAULT_CENTER = [10.3157, 123.8854];

// Covers all of Cebu Province (Santander in the south to Daanbantayan/Bantayan in the north)
export const CEBU_MAX_BOUNDS = [
  [9.40, 123.25],  // South-West
  [11.35, 124.60], // North-East
];

// Prevents zooming out beyond Cebu
export const CEBU_MIN_ZOOM = 10;

// Solid edge resistance so users cannot pan outside Cebu
export const CEBU_MAX_BOUNDS_VISCOSITY = 1.0;

// Nominatim viewbox format: left(minLon),top(maxLat),right(maxLon),bottom(minLat)
export const CEBU_NOMINATIM_VIEWBOX = "123.25,11.35,124.60,9.40";
