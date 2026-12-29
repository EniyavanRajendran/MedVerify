/**
 * Statistical Cold-Chain Drift Detection (CUSUM & EWMA) and SLA/Escrow Evaluation.
 */

export function computeCusumAndEwmaStep({
  readingTemp,
  readingHumidity,
  minTempC,
  maxTempC,
  prevCusumPos = 0,
  prevCusumNeg = 0,
  prevEwmaTemp = null,
  prevEwmaHumidity = null,
  lambda = 0.25,
  kFactor = 0.5,
  hThreshold = 4.5,
  recentRawTemps = []
}) {
  const targetTemp = (minTempC + maxTempC) / 2;
  const halfRange = Math.max((maxTempC - minTempC) / 2, 0.5);
  // Estimated process sigma scaled from permitted band
  const sigma = halfRange / 2;
  const k = kFactor * sigma;
  const h = hThreshold * sigma;

  const cusumPos = Math.max(0, prevCusumPos + (readingTemp - targetTemp - k));
  const cusumNeg = Math.max(0, prevCusumNeg + (targetTemp - readingTemp - k));

  const ewmaTemp =
    prevEwmaTemp === null ? readingTemp : lambda * readingTemp + (1 - lambda) * prevEwmaTemp;
  const ewmaHumidity =
    prevEwmaHumidity === null
      ? readingHumidity
      : lambda * readingHumidity + (1 - lambda) * prevEwmaHumidity;

  const outOfRangeNow = readingTemp < minTempC || readingTemp > maxTempC;
  const ewmaBreach = ewmaTemp < minTempC || ewmaTemp > maxTempC;
  const cusumBreach = cusumPos > h || cusumNeg > h;

  // Brief spike filtering: a single isolated out-of-range reading without CUSUM/EWMA breach
  // and without consecutive out-of-range neighbors is treated as a transient door-open spike.
  const prevWasOutOfRange =
    recentRawTemps.length > 0 &&
    (recentRawTemps[recentRawTemps.length - 1] < minTempC ||
      recentRawTemps[recentRawTemps.length - 1] > maxTempC);

  const isSustainedBreach = cusumBreach || ewmaBreach || (outOfRangeNow && prevWasOutOfRange);
  const isBriefSpike = outOfRangeNow && !isSustainedBreach;

  return {
    targetTemp,
    cusumPos: Number(cusumPos.toFixed(4)),
    cusumNeg: Number(cusumNeg.toFixed(4)),
    ewmaTemp: Number(ewmaTemp.toFixed(4)),
    ewmaHumidity: Number(ewmaHumidity.toFixed(4)),
    cusumThresholdH: Number(h.toFixed(4)),
    isBriefSpike,
    isSustainedBreach,
    cusumBreach,
    ewmaBreach
  };
}

export function evaluateSlaAndEscrow({ totalReadings, sustainedBreaches, lockedAmount }) {
  const breachRatio = totalReadings > 0 ? sustainedBreaches / totalReadings : 0;
  const slaCompliancePct = Number(Math.max(0, 100 - breachRatio * 100).toFixed(2));
  let status = 'RELEASED';
  let slashPct = 0;
  let reputationDelta = 1;

  if (sustainedBreaches >= 5 || slaCompliancePct < 75) {
    status = 'SLASHED';
    slashPct = 1.0;
    reputationDelta = -10;
  } else if (sustainedBreaches > 0) {
    status = 'PARTIALLY_SLASHED';
    slashPct = Math.min(0.5, sustainedBreaches * 0.1);
    reputationDelta = -3;
  }

  const slashedAmount = Number((lockedAmount * slashPct).toFixed(2));
  const releasedAmount = Number((lockedAmount - slashedAmount).toFixed(2));

  return {
    slaCompliancePct,
    status,
    slashedAmount,
    releasedAmount,
    reputationDelta
  };
}
