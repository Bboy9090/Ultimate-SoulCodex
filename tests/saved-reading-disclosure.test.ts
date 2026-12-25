import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import SavedReadingCard from "../client/src/components/SavedReadingCard";
import type { ClarityReadingModel } from "../client/src/lib/clarityReadingModel";

type Provenance = NonNullable<ClarityReadingModel["summaryProvenance"]>;
const text = "A reflection to read, not a calculated personality trait.";
const render = (provenance: Provenance, historical = false) => {
  const html = renderToStaticMarkup(React.createElement(SavedReadingCard, { narrative: text, historical, provenance }));
  const split = html.indexOf("<details");
  assert.ok(split > 0);
  return { visible: html.slice(0, split), disclosure: html.slice(split) };
};
const linked = { status: "references-linked", linkedReferences: 2 } as const;

test("matched reading keeps prose and the limited integrity result visible; full trace is closed initially", () => {
  const { visible, disclosure } = render({ ...linked, inputBinding: "matches",
    generatedAt: "2026-12-21T08:14:32.123Z", profileUpdateRelation: "no-later-update-recorded" });
  assert.ok(visible.includes(text));
  assert.match(visible, /Saved inputs and narrative match the recorded generation/);
  assert.match(visible, /not proof of your personality or behavior/);
  assert.doesNotMatch(visible, /Source trail:|2026-12-21T|Local generation receipt:/);
  assert.doesNotMatch(disclosure, /<details[^>]*\bopen(?:=|\s|>)/);
  assert.match(disclosure, /2 saved evidence reference\(s\) matched/);
  assert.match(disclosure, /dateTime="2026-12-21T08:14:32.123Z"/i);
  assert.match(disclosure, /December 21, 2026 at 8:14:32 AM (UTC|GMT)/);
  assert.match(disclosure, /Exact record:.*2026-12-21T08:14:32.123Z/);
  assert.match(disclosure, /not independent verification/);
});

test("unbound narrative and missing trace remain visible caveats, even with a later profile edit", () => {
  const { visible, disclosure } = render({status:"not-established",linkedReferences:0,profileUpdateRelation:"updated-after-generation"});
  assert.match(visible, /An exact match to the original inputs is not established/);
  assert.match(visible, /A matching evidence reference record is not established/);
  assert.match(visible, /Your profile was updated after this reading/);
  assert.ok(visible.includes(text));
  assert.doesNotMatch(visible, /Saved inputs and narrative match/);
  assert.match(disclosure, /Narrative generation time is not established/);
  assert.match(disclosure, /Review its source inputs/);
});

for (const inputBinding of ["mismatch","unsupported"] as const) {
  test(`historical ${inputBinding} reading visibly warns before showing saved text`, () => {
    const { visible, disclosure } = render({...linked, inputBinding}, true);
    assert.match(visible, /Historical reading · review required/);
    assert.match(visible, /not used in your current reading chapters/);
    assert.ok(visible.indexOf("not used in your current reading chapters") < visible.indexOf(text));
    assert.doesNotMatch(visible, /Saved inputs and narrative match/);
    assert.match(disclosure, /excluded from current reading chapters/);
    assert.match(disclosure, /Source-input currency cannot be established/);
  });
}

test("a matched receipt cannot conceal missing reference linkage or a later edit", () => {
  const { visible } = render({status:"not-established",linkedReferences:0,inputBinding:"matches",profileUpdateRelation:"updated-after-generation"});
  assert.match(visible, /Saved inputs and narrative match the recorded generation/);
  assert.match(visible, /A matching evidence reference record is not established/);
  assert.match(visible, /Your profile was updated after this reading/);
});
