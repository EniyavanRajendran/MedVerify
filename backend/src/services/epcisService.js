import crypto from 'crypto';

/**
 * Generates GS1 EPCIS 2.0 JSON-LD ObjectEvent / ShippingEvent payloads.
 */
export function buildEpcisObjectEvent({
  action = 'OBSERVE',
  bizStep = 'urn:epcglobal:cbv:bizstep:shipping',
  disposition = 'urn:epcglobal:cbv:disp:in_transit',
  gtin = '08901234567890',
  unitUuids = [],
  sourceOrgId,
  destinationOrgId,
  bizTransactionId
}) {
  const eventId = `urn:uuid:${crypto.randomUUID()}`;
  const cleanGtin = String(gtin).replace(/\D/g, '').padStart(14, '0').slice(0, 14);
  const epcList = unitUuids.map((u) => `urn:epc:id:sgtin:${cleanGtin.slice(0, 7)}.${cleanGtin.slice(7)}.${u}`);

  return {
    '@context': ['https://ref.gs1.org/standards/epcis/2.0.0/epcis-context.jsonld'],
    type: 'EPCISDocument',
    schemaVersion: '2.0',
    creationDate: new Date().toISOString(),
    epcisBody: {
      eventList: [
        {
          eventID: eventId,
          type: 'ObjectEvent',
          eventTime: new Date().toISOString(),
          eventTimeZoneOffset: '+05:30',
          epcList,
          action,
          bizStep,
          disposition,
          readPoint: { id: `urn:epc:id:sgln:medverify.${sourceOrgId}.0` },
          bizLocation: { id: `urn:epc:id:sgln:medverify.${destinationOrgId || sourceOrgId}.0` },
          bizTransactionList: bizTransactionId
            ? [{ type: 'desadv', bizTransaction: `urn:medverify:shipment:${bizTransactionId}` }]
            : []
        }
      ]
    }
  };
}
