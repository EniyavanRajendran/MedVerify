import {
  Shipment,
  ColdChainReading,
  SlaViolation,
  ScanTelemetry,
  Advisory
} from '../models/index.js';
import { computeCusumAndEwmaStep } from '../services/coldChainService.js';
import { runStDbscan } from '../services/stDbscanService.js';
import { fabricService } from '../services/fabricService.js';
import { dispatchNotification } from '../services/notificationService.js';
import { NOTIFICATION_EVENTS, ROLES } from '../config/constants.js';
import { env } from '../config/env.js';

export async function ingestColdChainReading(req, res, next) {
  try {
    const { shipmentId, temperatureC, humidityPct, sensorId = 'SIM-DHT22-01' } = req.body;
    const shipment = await Shipment.findById(shipmentId);
    if (!shipment) return res.status(404).json({ success: false, message: 'Shipment not found' });

    const limits = shipment.storageLimits || { minTempC: 2, maxTempC: 8 };
    const recent = await ColdChainReading.find({ shipmentId: shipment._id })
      .sort({ recordedAt: -1 })
      .limit(5)
      .lean();

    const prev = recent[0] || null;
    const step = computeCusumAndEwmaStep({
      readingTemp: Number(temperatureC),
      readingHumidity: Number(humidityPct),
      minTempC: limits.minTempC,
      maxTempC: limits.maxTempC,
      prevCusumPos: prev?.cusumPos || 0,
      prevCusumNeg: prev?.cusumNeg || 0,
      prevEwmaTemp: prev ? prev.ewmaTemp : null,
      prevEwmaHumidity: prev ? prev.ewmaHumidity : null,
      recentRawTemps: recent.slice().reverse().map((r) => r.temperatureC)
    });

    const reading = await ColdChainReading.create({
      shipmentId: shipment._id,
      organisationId: shipment.receiverOrganisationId,
      sensorId,
      temperatureC: Number(temperatureC),
      humidityPct: Number(humidityPct),
      cusumPos: step.cusumPos,
      cusumNeg: step.cusumNeg,
      ewmaTemp: step.ewmaTemp,
      ewmaHumidity: step.ewmaHumidity,
      isBriefSpike: step.isBriefSpike,
      isSustainedBreach: step.isSustainedBreach
    });

    let violation = null;
    if (step.isSustainedBreach) {
      const fabricRes = await fabricService.submitTransaction(
        env.fabricDrugChaincode,
        'updateCUSUM',
        [shipment.shipmentNumber, String(step.cusumPos), String(step.ewmaTemp), 'SUSTAINED_BREACH'],
        { userId: String(req.user?._id || 'SENSOR_GATEWAY') }
      );

      violation = await SlaViolation.create({
        shipmentId: shipment._id,
        distributorId: shipment.receiverOrganisationId,
        violationType: step.cusumBreach ? 'CUSUM_TEMP_DRIFT' : 'EWMA_TEMP_BREACH',
        severity: 'CRITICAL',
        metricValue: Number(temperatureC),
        thresholdValue: limits.maxTempC,
        penaltyPoints: 15,
        slashAmount: 1000,
        details: `Sustained drift detected: Temp=${temperatureC}C, CUSUM+=${step.cusumPos}, EWMA=${step.ewmaTemp}C (limits ${limits.minTempC}..${limits.maxTempC}C)`,
        fabricTxId: fabricRes.txId
      });

      await dispatchNotification({
        recipientOrganisationId: shipment.receiverOrganisationId,
        recipientRole: ROLES.GOVERNMENT,
        eventType: NOTIFICATION_EVENTS.COLD_CHAIN_VIOLATION,
        severity: 'CRITICAL',
        title: `Cold-Chain Breach: ${shipment.shipmentNumber}`,
        message: violation.details
      });
    }

    res.status(201).json({ success: true, data: { reading, step, violation } });
  } catch (err) {
    next(err);
  }
}

export async function runColdChainSensorSimulation(req, res, next) {
  try {
    const { shipmentId, pattern = 'SUSTAINED_DRIFT', count = 10 } = req.body;
    const shipment = await Shipment.findById(shipmentId);
    if (!shipment) return res.status(404).json({ success: false, message: 'Shipment not found' });

    const limits = shipment.storageLimits || { minTempC: 2, maxTempC: 8 };
    const mid = (limits.minTempC + limits.maxTempC) / 2;
    const results = [];

    for (let i = 0; i < Math.min(Number(count), 25); i++) {
      let temp = mid + (Math.random() - 0.5) * 0.8;
      if (pattern === 'BRIEF_SPIKE' && i === 4) {
        temp = limits.maxTempC + 2.5;
      } else if (pattern === 'SUSTAINED_DRIFT' && i >= 3) {
        temp = limits.maxTempC + 1.5 + (i - 3) * 0.6;
      }

      req.body = {
        shipmentId,
        temperatureC: Number(temp.toFixed(2)),
        humidityPct: Number((45 + Math.random() * 6).toFixed(1)),
        sensorId: 'SIM-COLDCHAIN-NODE-01'
      };

      const recent = await ColdChainReading.find({ shipmentId: shipment._id })
        .sort({ recordedAt: -1 })
        .limit(5)
        .lean();
      const prev = recent[0] || null;
      const step = computeCusumAndEwmaStep({
        readingTemp: req.body.temperatureC,
        readingHumidity: req.body.humidityPct,
        minTempC: limits.minTempC,
        maxTempC: limits.maxTempC,
        prevCusumPos: prev?.cusumPos || 0,
        prevCusumNeg: prev?.cusumNeg || 0,
        prevEwmaTemp: prev ? prev.ewmaTemp : null,
        prevEwmaHumidity: prev ? prev.ewmaHumidity : null,
        recentRawTemps: recent.slice().reverse().map((r) => r.temperatureC)
      });

      const reading = await ColdChainReading.create({
        shipmentId: shipment._id,
        organisationId: shipment.receiverOrganisationId,
        sensorId: req.body.sensorId,
        temperatureC: req.body.temperatureC,
        humidityPct: req.body.humidityPct,
        cusumPos: step.cusumPos,
        cusumNeg: step.cusumNeg,
        ewmaTemp: step.ewmaTemp,
        ewmaHumidity: step.ewmaHumidity,
        isBriefSpike: step.isBriefSpike,
        isSustainedBreach: step.isSustainedBreach,
        recordedAt: new Date(Date.now() + i * 60_000)
      });
      results.push(reading);
    }

    const breaches = results.filter((r) => r.isSustainedBreach).length;
    if (breaches > 0) {
      await SlaViolation.create({
        shipmentId: shipment._id,
        distributorId: shipment.receiverOrganisationId,
        violationType: 'CUSUM_TEMP_DRIFT',
        severity: 'CRITICAL',
        metricValue: results[results.length - 1].temperatureC,
        thresholdValue: limits.maxTempC,
        penaltyPoints: breaches * 5,
        slashAmount: breaches * 500,
        details: `Simulated ${pattern} produced ${breaches} sustained CUSUM/EWMA breach point(s)`
      });
    }

    res.status(201).json({ success: true, data: { pattern, generated: results.length, breaches, readings: results } });
  } catch (err) {
    next(err);
  }
}

export async function runStDbscanClustering(req, res, next) {
  try {
    const eps1Km = Number(req.body?.eps1Km || req.query?.eps1Km || 20);
    const eps2Hours = Number(req.body?.eps2Hours || req.query?.eps2Hours || 72);
    const minPts = Number(req.body?.minPts || req.query?.minPts || 3);

    const suspiciousScans = await ScanTelemetry.find({ isSuspicious: true })
      .sort({ scannedAt: -1 })
      .limit(500)
      .lean();

    const points = suspiciousScans.map((s) => ({
      id: String(s._id),
      lng: s.location.coordinates[0],
      lat: s.location.coordinates[1],
      timestamp: s.scannedAt,
      meta: { unitUuid: s.unitUuid, verdict: s.verdict, city: s.city, state: s.state }
    }));

    const result = runStDbscan(points, { eps1Km, eps2Hours, minPts });

    // Persist clusterId assignments back to ScanTelemetry
    for (let i = 0; i < suspiciousScans.length; i++) {
      await ScanTelemetry.updateOne(
        { _id: suspiciousScans[i]._id },
        { clusterId: result.labels[i] ?? -1 }
      );
    }

    const advisories = await Advisory.find({ status: 'ACTIVE' }).sort({ createdAt: -1 }).lean();

    res.json({ success: true, data: { ...result, activeAdvisories: advisories } });
  } catch (err) {
    next(err);
  }
}

export async function createGeoFencedAdvisory(req, res, next) {
  try {
    const {
      title,
      advisoryType = 'COUNTERFEIT_HOTSPOT',
      severity = 'HIGH',
      message,
      lng,
      lat,
      radiusKm = 15,
      clusterPointCount = 0,
      affectedRegionLabel
    } = req.body;

    const advisory = await Advisory.create({
      advisoryCode: `ADV-${Date.now().toString().slice(-8)}`,
      title,
      advisoryType,
      severity,
      message,
      centerLocation: { type: 'Point', coordinates: [Number(lng), Number(lat)] },
      radiusKm: Number(radiusKm),
      clusterPointCount: Number(clusterPointCount),
      affectedRegionLabel,
      issuedBy: req.user._id,
      expiresAt: new Date(Date.now() + 14 * 86400_000)
    });

    for (const role of [ROLES.PHARMACY, ROLES.HOSPITAL, ROLES.CONSUMER]) {
      await dispatchNotification({
        recipientRole: role,
        eventType: NOTIFICATION_EVENTS.GEO_FENCED_ADVISORY,
        severity: severity === 'CRITICAL' ? 'CRITICAL' : 'WARNING',
        title: `Geo-Fenced Advisory: ${title}`,
        message: `${affectedRegionLabel || 'Targeted Zone'} (${radiusKm} km radius): ${message}`,
        metadata: { advisoryId: advisory._id, lng, lat, radiusKm }
      });
    }

    res.status(201).json({ success: true, data: advisory });
  } catch (err) {
    next(err);
  }
}
