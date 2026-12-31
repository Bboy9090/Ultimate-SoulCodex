import assert from 'node:assert/strict';
import test from 'node:test';
import * as Astronomy from 'astronomy-engine';
import { calculateLunarHorizonWindowsCandidate } from '../packages/astrology/birth-moment-lunar-horizon-windows-candidate';
import type { EclipseObserver, Selection } from '../packages/astrology/birth-moment-local-eclipse-candidate';

const Astro: typeof Astronomy = (Astronomy as any).default ?? Astronomy;
const nyc = {latitude:40+43/60,longitude:-74-1/60,elevationMeters:8};
const tokyo = {latitude:35+41/60,longitude:139+42/60,elevationMeters:44};
const ABOVE = 'above_plus_one_degree', NEAR = 'within_one_degree_of_horizon', BELOW = 'below_minus_one_degree';
const peak2022 = '2022-11-08T10:59:13Z';
const peak2024 = '2024-03-25T07:12:51Z';
function local(utc: string, site: EclipseObserver, selection: Selection = 'nearest') {
  const result = calculateLunarHorizonWindowsCandidate(new Date(utc), site, selection);
  if (result.status !== 'calculated_candidate' || result.localWindows.status !== 'calculated_candidate') {
    throw new Error(JSON.stringify(result));
  }
  return { contacts:result.contacts, windows:result.localWindows };
}

function assertPartition(result: ReturnType<typeof local>) {
  for (const name of ['penumbral','partial','total'] as const) {
    const range = result.contacts.phases[name], phase = result.windows.phases[name];
    if (range === null) { assert.equal(phase,null); continue; }
    assert.ok(phase);
    const s = phase.segments;
    assert.ok(s.length > 0);
    assert.equal(s[0].beginUtc,range.beginUtc);
    assert.equal(s[s.length-1].endUtc,range.endUtc);
    const totals = {[ABOVE]:0,[NEAR]:0,[BELOW]:0};
    for (const [i,seg] of s.entries()) {
      const length = Date.parse(seg.endUtc)-Date.parse(seg.beginUtc);
      assert.ok(length > 0);
      if (i) {
        assert.equal(s[i-1].endUtc,seg.beginUtc);
        assert.notEqual(s[i-1].band,seg.band);
      }
      totals[seg.band]+=length;
    }
    assert.equal(phase.aboveThresholdDurationMs,totals[ABOVE]);
    assert.equal(phase.nearHorizonDurationMs,totals[NEAR]);
    assert.equal(phase.belowThresholdDurationMs,totals[BELOW]);
    assert.equal(Object.values(totals).reduce((a,b)=>a+b,0),Date.parse(range.endUtc)-Date.parse(range.beginUtc));
    if (name !== 'penumbral') {
      for (const seg of s) {
        assert.ok(result.windows.phases.penumbral.segments.some(parent=>parent.band===seg.band &&
          Date.parse(parent.beginUtc)<=Date.parse(seg.beginUtc) && Date.parse(parent.endUtc)>=Date.parse(seg.endUtc)));
      }
    }
  }
}

// Independent local reference: 06:41 EST moonset, maximum 05:59 EST;
// modeled +/-1-degree geometric band is distinct from apparent moonset.
test('NYC moonset interrupts 2022 total eclipse; do not claim the full total phase above +1 degree',()=>{
  const r=local(peak2022,nyc);
  assertPartition(r);
  const p=r.windows.phases.penumbral;
  assert.deepEqual(p.segments.map(x=>x.band),[ABOVE,NEAR,BELOW]);
  const set=Date.parse('2022-11-08T11:41:00Z');
  assert.ok(Date.parse(p.segments[0].endUtc)<set && set<Date.parse(p.segments[1].endUtc));
  assert.ok(set-Date.parse(p.segments[0].endUtc)<15*60_000);
  assert.ok(Date.parse(p.segments[1].endUtc)-set<5*60_000);
  assert.ok(r.windows.phases.total!.aboveThresholdDurationMs>0);
  assert.ok(r.windows.phases.total!.nearHorizonDurationMs>0);
  assert.equal(r.windows.moonAtBirth?.band,ABOVE);
  // Geometric center compared with published apparent altitude 6.5°;
  // small model and refraction difference expected.
  assert.ok(Math.abs(r.windows.moonAtBirth!.geometricCenterAltitudeDegrees-6.5)<0.6);
});

// Independent local reference: 17:56 JST moonrise, global maximum below
// horizon, eclipse finishes 18:32 JST. +1° corresponds to a later instant.
test('Tokyo rise during March 2024 penumbral eclipse preserves a late above-threshold window',()=>{
  const r=local(peak2024,tokyo);
  assertPartition(r);
  const p=r.windows.phases.penumbral;
  assert.deepEqual(p.segments.map(x=>x.band),[BELOW,NEAR,ABOVE]);
  const rise=Date.parse('2024-03-25T08:56:00Z');
  assert.ok(Math.abs(Date.parse(p.segments[0].endUtc)-rise)<5*60_000);
  assert.ok(Date.parse(p.segments[1].endUtc)>rise);
  assert.ok(Date.parse(p.segments[1].endUtc)-rise<15*60_000);
  assert.ok(Math.abs(Date.parse(p.segments[2].endUtc)-Date.parse('2024-03-25T09:32:00Z'))<120_000);
  assert.ok(p.aboveThresholdDurationMs>20*60_000 && p.aboveThresholdDurationMs<35*60_000);
  assert.equal(r.windows.moonAtBirth?.band,BELOW);
  assert.equal(r.windows.phases.partial,null);
  assert.equal(r.windows.phases.total,null);
});

test('September 2024 NYC partial eclipse wholly above threshold, including local midnight',()=>{
  const r=local('2024-09-18T02:44:17Z',nyc);
  assertPartition(r);
  for(const p of [r.windows.phases.penumbral,r.windows.phases.partial!]) {
    assert.deepEqual(p.segments.map(x=>x.band),[ABOVE]);
    assert.equal(p.nearHorizonDurationMs,0);
    assert.equal(p.belowThresholdDurationMs,0);
  }
  assert.equal(r.windows.phases.total,null);
});

test('February 1990 NYC total eclipse below threshold for every phase',()=>{
  const r=local('1990-02-09T19:11:08Z',nyc);
  assertPartition(r);
  for(const p of Object.values(r.windows.phases)) {
    assert.ok(p);
    assert.deepEqual(p.segments.map(x=>x.band),[BELOW]);
    assert.equal(p.aboveThresholdDurationMs,0);
    assert.equal(p.nearHorizonDurationMs,0);
  }
});

test('horizon band at birth near crossing, and no birth sample outside event',()=>{
  const a=local('2022-11-08T11:36:00Z',nyc);
  assert.equal(a.windows.moonAtBirth?.band,NEAR);
  const b=local('2022-11-08T07:00:00Z',nyc);
  assert.equal(b.contacts.birthPhase,'before_event');
  assert.equal(b.windows.moonAtBirth,null);
  assert.deepEqual(a.windows.phases,b.windows.phases);
});

test('missing, invalid or unsupported location preserves same independently calculated contacts',()=>{
  const valid=local(peak2022,nyc);
  for(const [site,reason] of [
    [undefined,'observer_missing'],[null,'observer_missing'],[{...nyc,latitude:NaN},'invalid_observer'],
    [{...nyc,longitude:181},'invalid_observer'],[{...nyc,elevationMeters:NaN},'invalid_observer'],
    [{...nyc,latitude:55.01},'latitude_outside_candidate_scope'],[{...nyc,latitude:-89},'latitude_outside_candidate_scope'],
  ] as const) {
    const r=calculateLunarHorizonWindowsCandidate(new Date(peak2022),site);
    if(r.status!=='calculated_candidate') throw new Error(JSON.stringify(r));
    assert.deepEqual(r.contacts.phases,valid.contacts.phases);
    assert.deepEqual(r.localWindows,{status:'unavailable',reason});
  }
});

test('no solar substitution, invalid birth or invalid selection; explicit preceding event',()=>{
  assert.deepEqual(calculateLunarHorizonWindowsCandidate(new Date('2024-04-08T18:17:20Z'),nyc),
    {status:'unavailable',reason:'selected_peak_not_lunar'});
  assert.deepEqual(calculateLunarHorizonWindowsCandidate(new Date(NaN),nyc),
    {status:'unavailable',reason:'global_peak_unavailable'});
  assert.deepEqual(calculateLunarHorizonWindowsCandidate(new Date(peak2022),nyc,'invalid' as Selection),
    {status:'unavailable',reason:'invalid_selection'});
  const r=local('2024-04-01T00:00:00Z',tokyo,'precedingOrAt');
  assert.match(r.contacts.globalPeak.peakUtc,/^2024-03-25T/);
  assert.equal(r.windows.moonAtBirth,null);
});

test('same-engine dense coordinate cross-check, both hemispheres and longitude edges',()=>{
  // This is a numerical consistency test, not an independent ephemeris.
  const sites=[
    nyc,tokyo,{latitude:0,longitude:0,elevationMeters:0},
    {latitude:55,longitude:179.9,elevationMeters:100},
    {latitude:-55,longitude:-179.9,elevationMeters:100},
    {latitude:-33.9,longitude:151.2,elevationMeters:50},
    {latitude:52,longitude:0,elevationMeters:100},
  ];
  const dates=[peak2022,peak2024,'1992-12-09T23:44:06Z','1987-10-07T04:01:32Z',
    '1990-02-09T19:11:08Z','2024-09-18T02:44:17Z'];
  for(const date of dates) for(const location of sites) {
    const r=local(date,location);
    assertPartition(r);
    const site=new Astro.Observer(location.latitude,location.longitude,location.elevationMeters);
    const segments=r.windows.phases.penumbral.segments;
    for(const seg of segments) {
      const start=Date.parse(seg.beginUtc),end=Date.parse(seg.endUtc);
      const n=Math.max(1,Math.ceil((end-start)/60_000));
      for(let i=0;i<n;i++){
        const t=new Date(start+(end-start)*(i+0.5)/n);
        const q=Astro.Equator(Astro.Body.Moon,t,site,true,true);
        const h=Astro.Horizon(t,site,q.ra,q.dec).altitude;
        const expected=h>1?ABOVE:h<-1?BELOW:NEAR;
        if(Math.min(Math.abs(h-1),Math.abs(h+1))>0.02) assert.equal(seg.band,expected,`${date}: ${t.toISOString()}`);
      }
    }
  }
});
