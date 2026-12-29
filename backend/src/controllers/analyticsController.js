import PDFDocument from 'pdfkit';
import {
  Organisation,
  Batch,
  MedicineUnit,
  Shipment,
  Recall,
  SlaViolation,
  ScanTelemetry,
  MedicationDispense,
  MedicationAdministration,
  Patient,
  AuditLog,
  ZkpProof,
  AiScanResult
} from '../models/index.js';
import { ROLES } from '../config/constants.js';

export async function getRoleAnalytics(req, res, next) {
  try {
    const role = req.params.role.toUpperCase();
    const days = Number(req.query.days || 30);
    const since = new Date(Date.now() - days * 86400_000);

    const [
      unitStatusCounts,
      verdictCounts,
      orgApprovalsByRole,
      recallSeverities,
      slaByType,
      dailyScans,
      zkpSummary,
      aiSummary
    ] = await Promise.all([
      MedicineUnit.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      ScanTelemetry.aggregate([
        { $match: { scannedAt: { $gte: since } } },
        { $group: { _id: '$verdict', count: { $sum: 1 } } }
      ]),
      Organisation.aggregate([
        { $group: { _id: { role: '$role', status: '$approvalStatus' }, count: { $sum: 1 } } }
      ]),
      Recall.aggregate([{ $group: { _id: '$severity', count: { $sum: 1 } } }]),
      SlaViolation.aggregate([{ $group: { _id: '$violationType', count: { $sum: 1 } } }]),
      ScanTelemetry.aggregate([
        { $match: { scannedAt: { $gte: since } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$scannedAt' } },
            total: { $sum: 1 },
            suspicious: { $sum: { $cond: ['$isSuspicious', 1, 0] } }
          }
        },
        { $sort: { _id: 1 } }
      ]),
      ZkpProof.aggregate([{ $group: { _id: '$verified', count: { $sum: 1 } } }]),
      AiScanResult.aggregate([{ $group: { _id: '$classification', count: { $sum: 1 } } }])
    ]);

    const roleMetrics = {};
    if (role === ROLES.MANUFACTURER && req.user?.organisationId) {
      roleMetrics.batches = await Batch.countDocuments({ manufacturerId: req.user.organisationId });
      roleMetrics.units = await MedicineUnit.countDocuments({ manufacturerId: req.user.organisationId });
      roleMetrics.shipments = await Shipment.countDocuments({ senderOrganisationId: req.user.organisationId });
    } else if (role === ROLES.PHARMACY && req.user?.organisationId) {
      roleMetrics.dispenses = await MedicationDispense.countDocuments({ pharmacyId: req.user.organisationId });
    } else if (role === ROLES.HOSPITAL && req.user?.organisationId) {
      roleMetrics.patients = await Patient.countDocuments({ hospitalId: req.user.organisationId });
      roleMetrics.administrations = await MedicationAdministration.countDocuments({
        hospitalId: req.user.organisationId
      });
    } else if (role === ROLES.GOVERNMENT) {
      roleMetrics.auditEvents = await AuditLog.countDocuments({ createdAt: { $gte: since } });
      roleMetrics.blockchainAnchoredUnits = await MedicineUnit.countDocuments({
        fabricTxId: { $ne: null }
      });
    }

    res.json({
      success: true,
      data: {
        role,
        windowDays: days,
        roleMetrics,
        unitStatusCounts,
        verdictCounts,
        orgApprovalsByRole,
        recallSeverities,
        slaByType,
        dailyScans,
        zkpSummary,
        aiSummary
      }
    });
  } catch (err) {
    next(err);
  }
}

export async function exportAnalyticsCsv(req, res, next) {
  try {
    const scans = await ScanTelemetry.find().sort({ scannedAt: -1 }).limit(200).lean();
    const header = 'Timestamp,UnitUUID,ScanType,Verdict,Suspicious,City,State,Longitude,Latitude\n';
    const rows = scans
      .map(
        (s) =>
          `"${new Date(s.scannedAt).toISOString()}","${s.unitUuid}","${s.scanType}","${s.verdict}",${s.isSuspicious},"${s.city || ''}","${s.state || ''}",${s.location?.coordinates?.[0] || 0},${s.location?.coordinates?.[1] || 0}`
      )
      .join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="medverify-analytics.csv"');
    res.send(header + rows);
  } catch (err) {
    next(err);
  }
}

export async function exportAnalyticsPdf(req, res, next) {
  try {
    const [orgCount, batchCount, unitCount, recallCount, scanCount] = await Promise.all([
      Organisation.countDocuments(),
      Batch.countDocuments(),
      MedicineUnit.countDocuments(),
      Recall.countDocuments(),
      ScanTelemetry.countDocuments()
    ]);

    const doc = new PDFDocument({ margin: 50 });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="medverify-regulatory-report.pdf"');
    doc.pipe(res);

    doc.fontSize(20).text('MEDVERIFY — Pharmaceutical Traceability & Security Report', { align: 'left' });
    doc.moveDown(0.5);
    doc.fontSize(10).text(`Generated: ${new Date().toISOString()}`);
    doc.text('Nandha Engineering College, Erode — Dept. of CSE (Cyber Security)');
    doc.moveDown();
    doc.fontSize(13).text('Platform Summary Metrics');
    doc.fontSize(11).text(`• Registered Organisations: ${orgCount}`);
    doc.text(`• Registered Medicine Batches: ${batchCount}`);
    doc.text(`• Tokenized Medicine Units: ${unitCount}`);
    doc.text(`• Issued Regulatory Recalls: ${recallCount}`);
    doc.text(`• Logged Verification Scans: ${scanCount}`);
    doc.end();
  } catch (err) {
    next(err);
  }
}
