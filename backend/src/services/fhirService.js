/**
 * HL7 FHIR R4 Resource Builders for Interoperable Healthcare Exchange.
 * Uses pseudonymous patient identifiers; never exposes plaintext PII in unencrypted channels.
 */

export function buildFhirPatientResource(patient) {
  return {
    resourceType: 'Patient',
    id: patient.pseudonymousId,
    meta: {
      profile: ['http://hl7.org/fhir/StructureDefinition/Patient']
    },
    identifier: [
      {
        system: 'urn:medverify:patient:pseudonym',
        value: patient.pseudonymousId
      }
    ],
    active: true,
    extension: [
      {
        url: 'urn:medverify:bloodGroup',
        valueString: patient.bloodGroup || 'UNKNOWN'
      },
      {
        url: 'urn:medverify:ageBand',
        valueString: patient.ageBand || 'UNSPECIFIED'
      }
    ]
  };
}

export function buildFhirMedicationRequest({ prescription, medicine, patientPseudoId }) {
  return {
    resourceType: 'MedicationRequest',
    id: prescription.prescriptionNumber,
    status: prescription.status === 'CANCELLED' ? 'cancelled' : 'active',
    intent: 'order',
    medicationCodeableConcept: {
      coding: [
        {
          system: 'http://snomed.info/sct',
          code: medicine.fhirMedicationCode || medicine.gtin,
          display: `${medicine.name} (${medicine.strength})`
        }
      ],
      text: `${medicine.name} - ${medicine.genericName}`
    },
    subject: {
      reference: `Patient/${patientPseudoId}`
    },
    authoredOn: new Date().toISOString(),
    dosageInstruction: [
      {
        text: prescription.dosageInstruction
      }
    ],
    dispenseRequest: {
      quantity: {
        value: prescription.quantityPrescribed,
        unit: medicine.dosageForm
      },
      validityPeriod: {
        end: new Date(prescription.validUntil).toISOString()
      }
    }
  };
}

export function buildFhirMedicationDispense({ dispense, medicine, unitUuid, patientPseudoId }) {
  return {
    resourceType: 'MedicationDispense',
    id: dispense.dispenseNumber,
    status: 'completed',
    medicationCodeableConcept: {
      coding: [
        {
          system: 'urn:gs1:gtin',
          code: medicine.gtin,
          display: `${medicine.name} (${medicine.strength})`
        }
      ]
    },
    subject: {
      reference: `Patient/${patientPseudoId || 'WALK_IN_VERIFIED'}`
    },
    supportingInformation: [
      {
        reference: `Device/medverify-unit-${unitUuid}`
      }
    ],
    whenHandedOver: new Date(dispense.dispensedAt || Date.now()).toISOString()
  };
}

export function buildFhirMedicationAdministration({ administration, medicine, unitUuid, patientPseudoId }) {
  return {
    resourceType: 'MedicationAdministration',
    id: String(administration._id),
    status: 'completed',
    medicationCodeableConcept: {
      coding: [
        {
          system: 'urn:gs1:gtin',
          code: medicine.gtin,
          display: `${medicine.name} (${medicine.strength})`
        }
      ]
    },
    subject: {
      reference: `Patient/${patientPseudoId}`
    },
    effectiveDateTime: new Date(administration.administeredAt || Date.now()).toISOString(),
    dosage: {
      route: { text: administration.route || 'ORAL' },
      text: administration.doseGiven
    },
    note: [
      {
        text: `Administered traced unit UUID ${unitUuid}`
      }
    ]
  };
}
