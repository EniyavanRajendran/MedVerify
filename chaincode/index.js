'use strict';

const DrugContract = require('./lib/drugContract');
const PatientRecordContract = require('./lib/patientRecordContract');

module.exports.DrugContract = DrugContract;
module.exports.PatientRecordContract = PatientRecordContract;
module.exports.contracts = [DrugContract, PatientRecordContract];
