import test from 'node:test';
import assert from 'node:assert/strict';
import {
  verifyAgainstIndependentReference,
  type EphemerisCandidate,
  type IndependentEphemerisReference,
  type VerificationPolicy,
} from '../server/services/astrology-verification';

const policy: VerificationPolicy = {
  status: 'approved',
  policyId: 'BOUNDARY-REGRESSION',
  maximumLongitudeDeltaDegrees: 0.001,
  approvedAt: '2026-09-24T00:00:00.000Z',
};

function candidate(longitude: number, sign = 'Aries'): EphemerisCandidate {
  return {
    body: 'Sun',
    sign,
    longitude,
    source: 'candidate-source',
    engine: 'candidate-engine',
    calculatedAt: '2026-09-24T00:00:00.000Z',
    inputTimestamp: '2000-01-01T12:00:00.000Z',
  };
}

function reference(longitude: number, sign = 'Aries'): IndependentEphemerisReference {
  return {
    body: 'Sun',
    sign,
    longitude,
    source: 'reference-source',
    engine: 'reference-engine',
    calculatedAt: '2026-09-24T00:00:01.000Z',
    inputTimestamp: '2000-01-01T12:00:00.000Z',
  };
}

test('verification fails closed when agreeing engines sit inside the sign-boundary tolerance', () => {
  const result = verifyAgainstIndependentReference(
    candidate(29.9995),
    reference(29.9996),
    policy,
  );

  assert.equal(result.status, 'rejected');
  if (result.status === 'rejected') {
    assert.equal(result.reason, 'sign_boundary_within_tolerance');
  }
});

test('verification still promotes placements safely away from a sign boundary', () => {
  const result = verifyAgainstIndependentReference(
    candidate(15.0001),
    reference(15.0002),
    policy,
  );

  assert.equal(result.status, 'verified');
});

test('cross-boundary sign disagreement remains a stronger rejection', () => {
  const result = verifyAgainstIndependentReference(
    candidate(29.9998, 'Aries'),
    reference(30.0001, 'Taurus'),
    policy,
  );

  assert.equal(result.status, 'rejected');
  if (result.status === 'rejected') {
    assert.equal(result.reason, 'sign_disagreement');
  }
});

test('agreement close to the Pisces/Aries wrap is withheld on either side', () => {
  for (const [longitude, sign] of [[359.9998, 'Pisces'], [0.0002, 'Aries']] as const) {
    const result = verifyAgainstIndependentReference(candidate(longitude, sign), reference(longitude, sign), policy);
    assert.equal(result.status, 'rejected');
    if (result.status === 'rejected') assert.equal(result.reason, 'sign_boundary_within_tolerance');
  }
});

test('two references with the same incorrectly labelled sign do not verify', () => {
  const result = verifyAgainstIndependentReference(candidate(45, 'Aries'), reference(45.0001, 'Aries'), policy);
  assert.equal(result.status, 'rejected');
  if (result.status === 'rejected') assert.equal(result.reason, 'sign_longitude_mismatch');
});
