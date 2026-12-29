/**
 * ST-DBSCAN (Spatio-Temporal Density-Based Spatial Clustering of Applications with Noise)
 * using Haversine great-circle distance (km) and temporal proximity (hours).
 */

const EARTH_RADIUS_KM = 6371;

export function haversineDistanceKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
}

/**
 * Runs ST-DBSCAN on GeoJSON telemetry events.
 * Each point: { id, lng, lat, timestamp (Date|number|string), meta }
 */
export function runStDbscan(points, { eps1Km = 15, eps2Hours = 48, minPts = 3 } = {}) {
  const n = points.length;
  const labels = new Array(n).fill(undefined); // undefined = unvisited, -1 = noise, >=1 = clusterId
  const UNVISITED = undefined;
  const NOISE = -1;
  let clusterId = 0;

  const timesMs = points.map((p) => new Date(p.timestamp).getTime());
  const eps2Ms = eps2Hours * 3600 * 1000;

  function retrieveNeighbors(idx) {
    const p = points[idx];
    const t = timesMs[idx];
    const neighbors = [];
    for (let j = 0; j < n; j++) {
      if (Math.abs(timesMs[j] - t) <= eps2Ms) {
        const dist = haversineDistanceKm(p.lat, p.lng, points[j].lat, points[j].lng);
        if (dist <= eps1Km) {
          neighbors.push(j);
        }
      }
    }
    return neighbors;
  }

  for (let i = 0; i < n; i++) {
    if (labels[i] !== UNVISITED) continue;

    const neighbors = retrieveNeighbors(i);
    if (neighbors.length < minPts) {
      labels[i] = NOISE;
      continue;
    }

    clusterId += 1;
    labels[i] = clusterId;
    const queue = neighbors.filter((idx) => idx !== i);
    const inQueue = new Set(queue);

    while (queue.length > 0) {
      const current = queue.shift();
      if (labels[current] === NOISE) {
        labels[current] = clusterId;
      }
      if (labels[current] !== UNVISITED) continue;

      labels[current] = clusterId;
      const currentNeighbors = retrieveNeighbors(current);
      if (currentNeighbors.length >= minPts) {
        for (const nb of currentNeighbors) {
          if ((labels[nb] === UNVISITED || labels[nb] === NOISE) && !inQueue.has(nb)) {
            queue.push(nb);
            inQueue.add(nb);
          }
        }
      }
    }
  }

  const clustersMap = new Map();
  const noisePoints = [];

  for (let i = 0; i < n; i++) {
    const cid = labels[i];
    if (cid === NOISE || cid === UNVISITED) {
      noisePoints.push({ ...points[i], clusterId: -1 });
    } else {
      if (!clustersMap.has(cid)) clustersMap.set(cid, []);
      clustersMap.get(cid).push({ ...points[i], clusterId: cid });
    }
  }

  const clusters = Array.from(clustersMap.entries()).map(([cid, members]) => {
    const centroidLat = members.reduce((sum, m) => sum + m.lat, 0) / members.length;
    const centroidLng = members.reduce((sum, m) => sum + m.lng, 0) / members.length;
    const maxRadiusKm = members.reduce(
      (max, m) => Math.max(max, haversineDistanceKm(centroidLat, centroidLng, m.lat, m.lng)),
      0.5
    );
    return {
      clusterId: cid,
      pointCount: members.length,
      centroid: { lat: Number(centroidLat.toFixed(6)), lng: Number(centroidLng.toFixed(6)) },
      recommendedRadiusKm: Number(Math.max(2, maxRadiusKm * 1.25).toFixed(2)),
      firstSeenAt: new Date(Math.min(...members.map((m) => new Date(m.timestamp).getTime()))),
      lastSeenAt: new Date(Math.max(...members.map((m) => new Date(m.timestamp).getTime()))),
      members
    };
  });

  return {
    params: { eps1Km, eps2Hours, minPts },
    totalPoints: n,
    clusterCount: clusters.length,
    noiseCount: noisePoints.length,
    clusters,
    noisePoints,
    labels
  };
}
