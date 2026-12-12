// ArcGIS queries stay in NZTM2000 (metres). Only search a single address or
// intersect its LINZ boundary. Never accept SQL, URLs or geometry from a buyer.
const linz = "https://services.arcgis.com/xdsHIIxuCWByZiCB/arcgis/rest/services/LINZ_NZ_";
const council = "https://services1.arcgis.com/n4yPwebTjJCmXB6W/arcgis/rest/services/";
const layers = {
  address: linz + "Addresses",
  boundary: linz + "Property_Boundaries",
  buildings: linz + "Building_Outlines",
  path: council + "Overland_Flow_Paths",
  plain: council + "Flood_Plains",
  ponding: council + "Flood_Prone_Areas",
  landslide: council + "Shallow_Landslide_Susceptibility",
  stormwater: council + "Stormwater_Pipe",
  zoning: council + "Unitary_Plan_Base_Zone",
};

// Full layer extents in EPSG:2193, reviewed 12 Dec 2026. A successful
// empty query outside a layer's published bounds is still inconclusive.
const extents = {
  path: [1704083, 5871407, 1828987, 6010059],
  plain: [1703950, 5871576, 1828978, 6007545],
  ponding: [1704033, 5872525, 1828731, 6009281],
  stormwater: [1711799, 5872488, 1825520, 6000402],
};

const current = "territorial_authority='Auckland' AND address_lifecycle='Current' AND is_land='T'";
const unknown = { status: "unknown" };

async function readJSON(message, limit) {
  let text = "";
  const decoder = new TextDecoder();
  for await (const chunk of message.body) {
    limit -= chunk.byteLength;
    if (limit < 0) throw new Error("Size limit");
    text += decoder.decode(chunk, { stream: true });
  }
  return JSON.parse(text + decoder.decode());
}

async function arcgis(layer, params) {
  const url = layers[layer] + "/FeatureServer/0";
  const response = await fetch(params ? url + "/query" : url + "?f=json", {
    ...(params && { method: "POST", body: new URLSearchParams({ f: "json", outSR: 2193, ...params }) }),
    redirect: "manual",
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error("Service unavailable");
  const result = await readJSON(response, 256 * 1024);
  if (result.error || (params && (!Array.isArray(result.features) ||
      result.features.length > params.resultRecordCount ||
      result.features.some(row => !row?.attributes)))) throw new Error("Invalid layer response");
  if (result.spatialReference && result.spatialReference.wkid !== 2193) throw new Error("Unexpected projection");
  return result;
}

function searchFilter(input) {
  if (typeof input !== "string" || input.length > 120) return;
  const query = input.normalize("NFD").replace(/\p{M}/gu, "").replace(/’/g, "'")
    .trim().toUpperCase().replace(/\s+/g, " ").replace(/\s*,\s*/g, ", ");
  const match = query.match(/^(?:[A-Z0-9-]{1,8}\/)?(\d{1,6})[A-Z]?(?:-\d+[A-Z]?)? [A-Z0-9][A-Z0-9 ,.'-]{1,}$/);
  if (!match) return;
  // LIKE wildcards are excluded above. Escape apostrophes in road names.
  return current + " AND address_number=" + Number(match[1]) +
    " AND UPPER(full_address_ascii) LIKE '" + query.replaceAll("'", "''") + "%'";
}

function address({ attributes: { address_id: id, full_address: label } }) {
  if (!Number.isSafeInteger(id) || typeof label !== "string" || !label.trim()) throw new Error("Invalid address");
  return { id, label };
}

function spatial(geometry, outFields, limit, returnGeometry = false) {
  // Tile mode avoids an expensive ordered scan for small spatial queries.
  return {
    geometry: JSON.stringify(geometry),
    geometryType: geometry.rings ? "esriGeometryPolygon" : "esriGeometryPoint",
    spatialRel: "esriSpatialRelIntersects", inSR: 2193,
    outFields, resultRecordCount: limit, returnGeometry, resultType: "tile",
  };
}

function validRings(rings) {
  return Array.isArray(rings) && rings.length && rings.every(ring =>
    Array.isArray(ring) && ring.length >= 4 &&
    ring.every(p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)) &&
    ring[0][0] === ring.at(-1)[0] && ring[0][1] === ring.at(-1)[1]);
}

async function boundary(point) {
  const data = await arcgis("boundary", spatial(point, "territorial_authority", 2, true));
  if (data.exceededTransferLimit || data.features.length !== 1 ||
      data.features[0].attributes.territorial_authority !== "Auckland") return;
  const rings = data.features[0].geometry?.rings;
  if (!validRings(rings) || rings.flat().length > 500 ||
      rings.flat().some(([x,y]) => Math.hypot(x - point.x, y - point.y) > 500)) return;
  return { rings };
}

async function buildings(site) {
  const data = await arcgis("buildings", spatial(site, "OBJECTID", 30, true));
  const outlines = data.features.map(feature => feature.geometry?.rings);
  if (data.exceededTransferLimit || !outlines.every(validRings) || outlines.flat(2).length > 3000) return null;
  return outlines;
}

async function intersects(layer, site) {
  const result = await arcgis(layer, spatial(site, "OBJECTID", 1));
  const [west, south, east, north] = extents[layer];
  const outside = site.rings.some(ring => ring.some(([x,y]) => x < west || x > east || y < south || y > north));
  if (result.features.length && Number.isInteger(result.features[0].attributes.OBJECTID)) return "mapped";
  return outside || result.features.length || result.exceededTransferLimit ? "unknown" : "no-match";
}

async function landslide(site) {
  const result = await arcgis("landslide", {
    ...spatial(site, "SusceptibilityValue", 8), returnDistinctValues: true,
  });
  const scale = ["Very Low", "Low", "Moderate", "High", "Very High"];
  const levels = result.features.map(row => scale.indexOf(row.attributes.SusceptibilityValue));
  if (!levels.length || levels.includes(-1) || result.exceededTransferLimit) return unknown;
  // Report the highest intersecting class. Low classes alone are coverage,
  // not a positive finding for our explicitly stated Moderate+ filter.
  const highest = Math.max(...levels);
  return { status: highest >= 2 ? "mapped" : "no-match", level: scale[highest] };
}

async function zoning(point) {
  const [result, metadata] = await Promise.all([
    arcgis("zoning", spatial(point, "ZONE", 2)), arcgis("zoning"),
  ]);
  if (result.features.length !== 1 || result.exceededTransferLimit) return unknown;
  const zones = metadata.fields.find(field => field.name === "ZONE").domain.codedValues;
  const label = zones.find(zone => zone.code === result.features[0].attributes.ZONE)?.name;
  if (!label || label === "DELETED") return unknown;
  return { status: "mapped", label };
}

async function check(id) {
  const data = await arcgis("address", {
    where: current + " AND address_id=" + id, outFields: "address_id,full_address",
    resultRecordCount: 2, returnGeometry: true,
  });
  if (data.exceededTransferLimit || data.features.length !== 1 || address(data.features[0]).id !== id) return;
  const { label } = address(data.features[0]);
  const { x, y } = data.features[0].geometry || {};
  if (!Number.isFinite(x) || !Number.isFinite(y)) return;
  const point = { x, y };
  const site = await boundary(point);
  if (!site) return { label, manual: true };

  const presence = layer => intersects(layer, site).catch(() => "unknown");
  const [path, plain, ponding, pipe, slope, zone, outlines] = await Promise.all([
    presence("path"), presence("plain"), presence("ponding"), presence("stormwater"),
    landslide(site).catch(() => unknown), zoning(point).catch(() => unknown), buildings(site).catch(() => null),
  ]);
  const flood = [path, plain, ponding];
  const status = flood.includes("mapped") ? "mapped" : flood.includes("unknown") ? "unknown" : "no-match";
  return {
    label, checked: new Date().toISOString(), point, rings: site.rings, outlines,
    checks: {
      flow: { status, path, plain, ponding }, landslide: slope,
      stormwater: { status: pipe }, zoning: zone,
    },
  };
}

export async function propertyRequest(request) {
  const reply = (value, status = 200) => Response.json(value, {
    status, headers: { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
  });
  if (request.method !== "POST") return reply({}, 405);
  if (request.headers.get("Origin") !== new URL(request.url).origin) return reply({}, 403);
  if (request.headers.get("Content-Type")?.split(";")[0] !== "application/json") return reply({}, 415);
  const body = await readJSON(request, 1024).catch(() => null);
  if (!body || Object.keys(body).length !== 1) return reply({}, 400);
  try {
    if (Number.isSafeInteger(body.id) && body.id > 0) {
      const result = await check(body.id);
      return result ? reply(result) : reply({}, 404);
    }
    const where = searchFilter(body.query);
    if (!where) return reply({}, 400);
    const data = await arcgis("address", {
      where, outFields: "address_id,full_address", returnGeometry: false,
      resultRecordCount: 8, orderByFields: "full_address ASC",
    });
    const matches = data.features.map(address);
    // Identical labels provide no way to choose the right address point.
    if (new Set(matches.map(match => match.label)).size !== matches.length) return reply({ manual: true });
    return reply({ matches, more: !!data.exceededTransferLimit });
  } catch {
    return reply({}, 503);
  }
}
