import { useRef, useState, type FormEvent } from "react";
import type { OfflineCodexProfile } from "@soulcodex/core";
import { isCoordinateWithinRange, isValidIanaTimezone } from "@shared/schema";
import { qualifiedBirthplaceReference } from "@shared/birthplace-reference";
import { apiRequest } from "@/lib/queryClient";
import { correctionInputs, saveProfileCorrection, type ProfileCorrectionInput } from "@/lib/profileCorrection";

type ProposedPlace = NonNullable<ReturnType<typeof qualifiedBirthplaceReference>>;

function errorMessage(cause: unknown): string {
  if (cause && typeof cause === "object" && "issues" in cause && Array.isArray(cause.issues)) {
    return cause.issues.map(issue => typeof issue?.message === "string" ? issue.message : "").filter(Boolean).join(". ");
  }
  return cause instanceof Error ? cause.message : "The correction could not be saved.";
}

export default function OfflineProfileCorrection({ profile, includeNameNumerology, onSaved, onCancel }: {
  profile: OfflineCodexProfile;
  includeNameNumerology: boolean;
  onSaved: (updated: OfflineCodexProfile) => void;
  onCancel: () => void;
}) {
  // Capture exactly the reviewed snapshot: a later refetch must not silently
  // change the version this form overwrites.
  const [reviewed] = useState(profile);
  const [input, setInput] = useState(() => correctionInputs(reviewed));
  const [confirmed, setConfirmed] = useState(false);
  const [locationStatus, setLocationStatus] = useState("");
  const [proposed, setProposed] = useState<ProposedPlace | null>(null);
  const [locating, setLocating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState("");
  const revision = useRef(0);
  const savingRef = useRef(false);
  const invalidateLookup = () => {
    revision.current++;
    setLocating(false);
    setProposed(null);
  };
  const update = (key: keyof ProfileCorrectionInput, value: string) => {
    setFailure("");
    if (key === "birthLocation") {
      invalidateLookup();
      setConfirmed(false);
      setLocationStatus("Location changed. Verify or enter its matching timezone and coordinates.");
      setInput(current => ({ ...current, birthLocation: value, timezone: "", latitude: "", longitude: "" }));
    } else {
      if (key === "latitude" || key === "longitude" || key === "timezone") {
        invalidateLookup();
        setConfirmed(false);
        setLocationStatus("Manual accuracy details require your confirmation.");
      }
      setInput(current => ({ ...current, [key]: value }));
    }
  };
  const clearAccuracy = () => {
    invalidateLookup();
    setConfirmed(false);
    setInput(current => ({ ...current, timezone: "", latitude: "", longitude: "" }));
  };
  const accept = (place: ProposedPlace) => {
    setInput(current => ({ ...current, birthLocation: place.normalizedPlace, latitude: place.lat, longitude: place.lng, timezone: place.timezone }));
    setProposed(null);
    setConfirmed(true);
    setLocationStatus(`Using ${place.normalizedPlace} · city reference point, not exact birth-site coordinates.`);
  };
  const resolvePlace = async () => {
    const place = input.birthLocation.trim();
    clearAccuracy();
    if (!place) {
      setLocationStatus("Enter a city, region and country first.");
      return;
    }
    const currentRevision = revision.current;
    setLocating(true);
    setLocationStatus("Looking up location…");
    try {
      const local = qualifiedBirthplaceReference(place);
      if (local) {
        // Even a qualified offline lookup is shown before acceptance here.
        setProposed(local);
      } else {
        if (typeof navigator !== "undefined" && !navigator.onLine) throw new Error("No qualified offline location match.");
        // Explicit lookup sends only the location text; saving sends nothing.
        const response = await apiRequest("POST", "/api/location/resolve", { place });
        const result = await response.json();
        if (revision.current !== currentRevision) return;
        if (typeof result.normalizedPlace !== "string" || !result.normalizedPlace.trim() ||
          typeof result.latitude !== "number" || !isCoordinateWithinRange(result.latitude, -90, 90) ||
          typeof result.longitude !== "number" || !isCoordinateWithinRange(result.longitude, -180, 180) ||
          !isValidIanaTimezone(result.timezone)) throw new Error("Invalid location response.");
        setProposed({ normalizedPlace: result.normalizedPlace, lat: String(result.latitude), lng: String(result.longitude), timezone: result.timezone });
      }
      setLocationStatus("Check the returned place before accepting its details.");
    } catch {
      if (revision.current !== currentRevision) return;
      setLocationStatus("Location lookup unavailable. Enter accuracy details manually or leave time, timezone and coordinates blank.");
    } finally {
      if (revision.current === currentRevision) setLocating(false);
    }
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (savingRef.current || locating || proposed) return;
    savingRef.current = true;
    setSaving(true);
    setFailure("");
    try {
      const updated = await saveProfileCorrection(reviewed, input, includeNameNumerology, confirmed);
      onSaved(updated);
    } catch (cause) {
      setFailure(errorMessage(cause));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };
  const hasAccuracy = Boolean(input.timezone || input.latitude || input.longitude);
  const changed = JSON.stringify(input) !== JSON.stringify(correctionInputs(reviewed));
  const disabled = saving || locating || Boolean(proposed) || !changed || (hasAccuracy && !confirmed);
  const field = (key: keyof ProfileCorrectionInput, label: string, type = "text", autocomplete = "off") => (
    <label className="flex min-w-0 flex-col gap-1.5 text-sm text-[var(--sc-stone)]" key={key}>
      {label}
      <input className="sc-input min-h-11 w-full rounded-xl border border-[var(--sc-line)] bg-black/20 px-3 text-[var(--sc-ivory)]" type={type}
        name={key} autoComplete={autocomplete} value={String(input[key] ?? "")} onChange={event => update(key, event.target.value)}
        data-testid={`correct-${key}`} disabled={saving} />
    </label>
  );
  return (
    <section className="sc-panel relative mb-6 p-5 sm:p-7" aria-labelledby="profile-correction-title" data-testid="offline-profile-correction" data-profile-correction-open="true">
      <h2 className="font-serif text-2xl text-[var(--sc-ivory)]" id="profile-correction-title">Correct birth details</h2>
      <p className="my-3 text-sm leading-6 text-[var(--sc-stone)]">Keep this profile and its identity. Saving regenerates your local reading and removes prior chart verification; online verification is a separate choice. Nothing is uploaded when you save.</p>
      <form onSubmit={save} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          {field("name", "Display name", "text", "nickname")}
          {field("fullBirthName", "Full birth name (optional)", "text", "name")}
          {field("birthDate", "Birth date", "date", "bday")}
          {field("birthTime", "Birth time (blank if unknown)", "time")}
        </div>
        {field("birthLocation", "Birth city, region, country")}
        <button type="button" className="sc-button-secondary disabled:cursor-not-allowed disabled:opacity-45" onClick={() => void resolvePlace()} disabled={saving || locating}>
          {locating ? "Looking up…" : "Find location details"}
        </button>
        <p className="text-xs text-[var(--sc-stone)]">Lookup uses an on-device reference when available; other lookups send only the entered place text.</p>
        {locationStatus && <p role="status" className="text-sm text-[var(--sc-stone)]">{locationStatus}</p>}
        {proposed && <div className="rounded-xl border border-[var(--sc-line)] p-4" data-testid="correction-location-proposal">
          <p className="break-words text-[var(--sc-ivory)]">{proposed.normalizedPlace}</p>
          <p className="mt-1 text-xs text-[var(--sc-stone)]">{proposed.timezone} · {proposed.lat}, {proposed.lng}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="sc-button-primary" onClick={() => accept(proposed)}>Confirm this place</button>
            <button type="button" className="sc-button-secondary" onClick={() => { invalidateLookup(); setLocationStatus("Location not accepted. Refine the place or enter its details manually."); }}>Not this place</button>
          </div>
        </div>}
        <div className="grid gap-3 sm:grid-cols-2">
          {field("timezone", "Birthplace time zone (IANA)")}
          {field("latitude", "Latitude (decimal, optional)")}
          {field("longitude", "Longitude (decimal, optional)")}
        </div>
        {hasAccuracy && <label className="flex items-start gap-3 rounded-xl border border-[var(--sc-line)] p-3 text-sm text-[var(--sc-ivory)]">
          <input type="checkbox" className="mt-1 size-5 shrink-0 accent-[var(--sc-gold)]" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} disabled={saving || locating || Boolean(proposed)} data-testid="correct-accuracy-confirmed" />
          I confirm these details belong to the entered birthplace. City references are approximate.
        </label>}
        {input.birthTime && !isValidIanaTimezone(input.timezone) && <p role="status" className="text-sm text-[var(--sc-stone)]">A known time needs its birth timezone. If the time is unknown, clear it explicitly.</p>}
        {failure && <p role="alert" className="break-words text-sm text-[var(--sc-danger)]">{failure}</p>}
        <div className="flex flex-wrap gap-3">
          <button type="submit" className="sc-button-primary disabled:cursor-not-allowed disabled:opacity-45" disabled={disabled} data-testid="save-profile-correction">{saving ? "Saving…" : "Save and rebuild local reading"}</button>
          <button type="button" className="sc-button-secondary disabled:opacity-45" disabled={saving} onClick={() => { invalidateLookup(); onCancel(); }}>Cancel</button>
        </div>
      </form>
    </section>
  );
}
