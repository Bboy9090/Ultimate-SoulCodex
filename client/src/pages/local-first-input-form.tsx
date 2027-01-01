import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLocation } from "wouter";
import {
  birthDataSchema,
  isCoordinateWithinRange,
  isValidIanaTimezone,
  type BirthData,
} from "@shared/schema";
import type { OfflineCodexProfile } from "@soulcodex/core";
import { generateFoundationOfflineCodexProfile } from "@/lib/foundationOfflineCodex";
import { apiRequest } from "@/lib/queryClient";
import { loadOfflineProfile, replaceOfflineProfile, saveOfflineProfile } from "@/lib/offlineProfileStore";
import { loadActiveProfile, saveActiveProfile } from "@/lib/ActiveProfileRepository";
import {
  reconcileActiveProfile,
  reconcileOfflineProfile,
  profileNeedsOnlineVerification,
} from "@/lib/profileVerificationReconciliation";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import Navigation from "@/components/navigation";
import { useToast } from "@/hooks/use-toast";
import { useProductAccess } from "@/hooks/useProductAccess";
import { tierAllowsCapability } from "@shared/product-access";
import {
  ArrowRight,
  Calendar,
  Check,
  Clock,
  Compass,
  Database,
  Loader2,
  MapPin,
  ShieldCheck,
  Sparkles,
  User,
} from "lucide-react";

import { qualifiedBirthplaceReference } from "@shared/birthplace-reference";

type ResolvedPlace = NonNullable<ReturnType<typeof qualifiedBirthplaceReference>>;

async function requestVerificationWhenOnline(
  data: BirthData,
  localProfile: OfflineCodexProfile,
): Promise<boolean> {
  if (!isValidIanaTimezone(data.timezone)) return false;
  if (typeof navigator !== "undefined" && !navigator.onLine) return false;

  try {
    const response = await apiRequest("POST", "/api/verification/profile", {
      birthDate: data.birthDate,
      ...(data.birthTime ? { birthTime: data.birthTime } : {}),
      timezone: data.timezone,
      latitude: data.latitude,
      longitude: data.longitude,
    });
    const verification = await response.json();
    const syncedAt = verification.updatedAt || new Date().toISOString();
    const latestLocal = await loadOfflineProfile(localProfile.id);
    if (!latestLocal) throw new Error("This local profile was removed during verification.");
    const hydrated = reconcileOfflineProfile(latestLocal, verification, syncedAt, localProfile);
    // A correction in another tab can supersede this request after it starts.
    // Compare and replace the reviewed offline snapshot before touching the active mirror.
    await replaceOfflineProfile(latestLocal, hydrated);

    const currentActive = loadActiveProfile().profile;
    if (currentActive?.id === localProfile.id) {
      const activeSave = saveActiveProfile(
        reconcileActiveProfile(currentActive, verification, syncedAt, localProfile),
      );
      if (!activeSave.success) {
        throw new Error(
          activeSave.error || "Verified profile reconciliation failed.",
        );
      }
    }

    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("soulcodex:profile-updated", {
          detail: { localId: localProfile.id, verifiedAt: syncedAt },
        }),
      );
    }
    return !profileNeedsOnlineVerification(hydrated);
  } catch (error) {
    console.warn(
      "[local-first-create] Requested online verification could not complete; local profile remains available",
      error,
    );
    return false;
  }
}

export default function LocalFirstInputForm() {
  const { tier } = useProductAccess();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [isCreating, setIsCreating] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const lookupRevision = useRef(0);
  const [proposedPlace, setProposedPlace] = useState<ResolvedPlace | null>(null);
  const [locationStatus, setLocationStatus] = useState("");
  const [verifyOnline, setVerifyOnline] = useState(false);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const stepHeading = useRef<HTMLParagraphElement>(null);
  const previousStep = useRef(step);
  useEffect(() => {
    if (previousStep.current === step) return;
    previousStep.current = step;
    // The preceding Continue button may have been below the fold. Return the
    // user's focus and scroll position to the new step, not the removed button.
    stepHeading.current?.focus({ preventScroll: true });
    // The panel itself is overflow-hidden; scrollIntoView can scroll that
    // ancestor and still leave the title behind the fixed header.
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [step]);

  const form = useForm<BirthData>({
    resolver: zodResolver(birthDataSchema),
    defaultValues: {
      name: "",
      fullBirthName: "",
      birthDate: "",
      birthTime: "",
      birthLocation: "",
      timezone: "",
      latitude: "",
      longitude: "",
    },
  });

  const birthTime = form.watch("birthTime");
  const timezone = form.watch("timezone");
  const latitude = form.watch("latitude");
  const longitude = form.watch("longitude");
  const onlineEvidenceInputsReady = !isLocating && !proposedPlace && isValidIanaTimezone(timezone);
  const exactChartInputsReady = Boolean(
    birthTime &&
      onlineEvidenceInputsReady &&
      isCoordinateWithinRange(latitude, -90, 90) &&
      isCoordinateWithinRange(longitude, -180, 180),
  );

  const advanceStep = async () => {
    if (step === 1) {
      const valid = await form.trigger(["name", "birthDate", "birthTime", "fullBirthName"], { shouldFocus: true });
      if (!valid) return;
      setStep(2);
      return;
    }
    if (step === 2) {
      if (isLocating || proposedPlace) return;
      const valid = await form.trigger(["birthLocation", "timezone", "latitude", "longitude"], { shouldFocus: true });
      if (!valid) return;
      setStep(3);
    }
  };

  const invalidateLookup = () => {
    lookupRevision.current++;
    setIsLocating(false);
    setProposedPlace(null);
  };

  const clearLocationEvidence = () => {
    invalidateLookup();
    setVerifyOnline(false);
    for (const name of ["latitude", "longitude", "timezone"] as const) {
      form.setValue(name, "", { shouldValidate: true, shouldDirty: true });
    }
  };

  const applyLocation = (result: ResolvedPlace) => {
    form.setValue("birthLocation", result.normalizedPlace, { shouldValidate: true, shouldDirty: true });
    form.setValue("latitude", result.lat, { shouldValidate: true, shouldDirty: true });
    form.setValue("longitude", result.lng, { shouldValidate: true, shouldDirty: true });
    form.setValue("timezone", result.timezone, { shouldValidate: true, shouldDirty: true });
    setProposedPlace(null);
    setLocationStatus(`Using ${result.normalizedPlace} · city reference point, not exact birth-site coordinates.`);
  };

  const resolveLocation = async () => {
    const location = form.getValues("birthLocation").trim();
    clearLocationEvidence();
    const revision = lookupRevision.current;
    if (!location) {
      setLocationStatus("Enter the birth city, region and country first.");
      return;
    }

    setIsLocating(true);
    setLocationStatus("Looking up birth location…");
    try {
      const local = qualifiedBirthplaceReference(location);
      if (local) {
        applyLocation(local);
        return;
      }
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        setLocationStatus("No qualified offline match. Add the city, region and country, or enter accuracy details manually.");
        return;
      }

      const response = await apiRequest("POST", "/api/location/resolve", { place: location });
      const resolved = await response.json();
      if (revision !== lookupRevision.current) return;
      if (typeof resolved.normalizedPlace !== "string" || !resolved.normalizedPlace.trim()
        || typeof resolved.latitude !== "number" || !isCoordinateWithinRange(resolved.latitude, -90, 90)
        || typeof resolved.longitude !== "number" || !isCoordinateWithinRange(resolved.longitude, -180, 180)
        || !isValidIanaTimezone(resolved.timezone)) {
        throw new Error("Incomplete or invalid location response");
      }
      setProposedPlace({
        normalizedPlace: resolved.normalizedPlace,
        lat: String(resolved.latitude),
        lng: String(resolved.longitude),
        timezone: resolved.timezone,
      });
      setLocationStatus("Confirm the returned location before its coordinates are used.");
    } catch (error) {
      if (revision !== lookupRevision.current) return;
      console.warn("[local-first-create] Location lookup failed", error);
      setLocationStatus("Location lookup unavailable. Enter accuracy details manually or choose a date-only reading. Soul Codex will not substitute your current device timezone.");
    } finally {
      if (revision === lookupRevision.current) setIsLocating(false);
    }
  };

  const updateManualLocationValue = (onChange: (value: string) => void, value: string) => {
    invalidateLookup();
    setVerifyOnline(false);
    setLocationStatus("Using manually entered accuracy details. Check that they match the birthplace.");
    onChange(value);
  };

  const onSubmit = async (data: BirthData) => {
    if (step !== 3 || isLocating || proposedPlace || isCreating) return;
    setIsCreating(true);
    try {
      const profile = generateFoundationOfflineCodexProfile(data, { includeNameNumerology: tierAllowsCapability(tier, "full_name_numerology") });
      await saveOfflineProfile(profile);

      const activeSave = saveActiveProfile({
        id: profile.id,
        name: profile.name,
        codename: profile.name,
        fullBirthName: profile.fullBirthName ?? undefined,
        birthDate: profile.birthDate,
        birthTime: profile.birthTime ?? undefined,
        birthTimeStatus: profile.birthTimeStatus,
        birthLocation: profile.birthLocation,
        timezone: profile.timezone,
        latitude: profile.latitude ?? undefined,
        longitude: profile.longitude ?? undefined,
        birthplace: { city: profile.birthLocation },
        sunSign: profile.astrologyData.sunSign,
        moonSign: profile.astrologyData.moonSign,
        risingSign: profile.astrologyData.risingSign,
        astrologyData: profile.astrologyData,
        lifePathNumber: profile.numerologyData.lifePath,
        numerologyData: profile.numerologyData,
        archetype: profile.archetypeData.title,
        synthesis: profile.depthInterpretation,
        createdAt: profile.createdAt,
        updatedAt: profile.updatedAt,
      });

      if (!activeSave.success) {
        throw new Error(
          activeSave.error || "The active profile could not be registered.",
        );
      }

      let verificationCompleted = false;
      if (verifyOnline) {
        if (onlineEvidenceInputsReady) {
          // The user explicitly opted in, so finish the evidence reconciliation
          // before opening the profile. Navigating while this request was still
          // in flight allowed the profile query to cache the unresolved local
          // snapshot even though verified Moon/Rising data arrived moments later.
          verificationCompleted = await requestVerificationWhenOnline(data, profile);
        }
      }

      toast({
        title: "Soul Codex created on this device",
        description: verifyOnline && onlineEvidenceInputsReady
          ? verificationCompleted
            ? "Your local reading is ready. The online verification request completed and supported evidence was reconciled into this same local profile."
            : "Your local reading is ready, but online verification did not complete for every component. Any supported results were saved; inspect the profile and retry unresolved components without entering your birth details again. No unresolved result was guessed or promoted."
          : exactChartInputsReady
            ? "Your chart calculation inputs are saved locally. Moon and Rising candidates are calculable, but Soul Codex will not promote them as chart facts until you choose Verify online."
            : "Your local reading is ready. No profile data was uploaded for verification.",
      });
      setLocation(`/profile/${profile.id}`);
    } catch (error) {
      console.error("Local profile creation failed", error);
      toast({
        title: "Unable to create profile",
        description:
          error instanceof Error
            ? error.message
            : "The local reading could not be generated.",
        variant: "destructive",
      });
    } finally {
      setIsCreating(false);
    }
  };

  const inputClass =
    "h-12 rounded-xl border-[var(--sc-line)] bg-white/[0.045] px-4 text-[var(--sc-ivory)] shadow-inner placeholder:text-[var(--sc-stone)]/70 focus-visible:border-[var(--sc-gold)]/60 focus-visible:ring-[var(--sc-gold)]/20";

  return (
    <div className="sc-app-shell">
      <Navigation />
      <main className="sc-page pb-20">
        <section className="sc-onboarding-intro mx-auto mb-5 max-w-3xl text-center sm:mb-8">
          <div className="sc-eyebrow mb-2 justify-center">
            <Sparkles className="h-3.5 w-3.5" /> Build your identity map
          </div>
          <h1 className="sc-display sc-display-gradient text-3xl sm:text-5xl">
            Create your Soul Codex
          </h1>
          <p className="sc-lede mx-auto mt-5 max-w-2xl">
            Start with your birth details. Your Codex stays on this device unless you choose online verification.
          </p>
        </section>

        <div className="mx-auto grid max-w-6xl gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="sc-panel overflow-hidden">
            <div className="border-b border-[var(--sc-line)] px-5 py-5 sm:px-8">
              <div className="flex items-start gap-3">
                <div className="sc-icon-well"><Compass className="h-5 w-5" /></div>
                <div>
                  <p ref={stepHeading} tabIndex={-1} className="sc-onboarding-step-title font-semibold text-[var(--sc-ivory)]">Step {step} of 3 · {step === 1 ? "Identity basics" : step === 2 ? "Birth details" : "Verify and create"}</p>
                  <p className="mt-1 text-sm leading-6 text-[var(--sc-stone)]">
                    {step === 1
                      ? "Start with only the basics needed to build your local Codex."
                      : step === 2
                        ? "Add the birth details you know. Unknown information can stay unknown."
                        : "Review the evidence status, choose whether to verify online, and create your Codex."}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 border-b border-[var(--sc-line)] px-5 py-3 sm:px-8" role="progressbar" aria-label="Onboarding progress" aria-valuemin={1} aria-valuemax={3} aria-valuenow={step}>
              {[
                [1, "Basics"],
                [2, "Birth"],
                [3, "Create"],
              ].map(([number, label]) => (
                <div key={String(number)} className="min-w-0">
                  <div className={`sc-onboarding-progress h-1.5 rounded-full ${step >= Number(number) ? "bg-[var(--sc-gold)]" : "bg-white/[0.08]"}`} />
                  <p className={`mt-2 text-[10px] font-semibold uppercase tracking-[.12em] ${step === Number(number) ? "text-[var(--sc-gold-bright)]" : "text-[var(--sc-stone)]"}`}>{label}</p>
                </div>
              ))}
            </div>

            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5 p-5 sm:space-y-7 sm:p-8">
                {step === 1 && (
                  <>
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-1.5 text-[var(--sc-ivory-soft)]"><User className="h-4 w-4" /> Display name</FormLabel>
                      <FormControl><Input {...field} className={inputClass} placeholder="Name or alias for this profile" data-testid="input-name" /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="fullBirthName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-1.5 text-[var(--sc-ivory-soft)]"><User className="h-4 w-4" /> Full birth name <span className="ml-auto text-[11px] font-normal text-[var(--sc-stone)]">optional if unknown</span></FormLabel>
                      <FormControl><Input {...field} className={inputClass} placeholder="Full name at birth, if known" data-testid="input-full-birth-name" /></FormControl>
                      <FormMessage />
                      <p className="text-xs leading-5 text-[var(--sc-stone)]">Used for name-based numerology. Leave blank if unknown; Soul Codex will not substitute your nickname.</p>
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
                  <FormField
                    control={form.control}
                    name="birthDate"
                    render={({ field }) => (
                      <FormItem className="min-w-0">
                        <FormLabel className="flex items-center gap-1.5 text-[var(--sc-ivory-soft)]"><Calendar className="h-4 w-4" /> Birth date</FormLabel>
                        <FormControl><Input {...field} className={`${inputClass} min-w-0 max-w-full`} type="date" data-testid="input-birth-date" /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="birthTime"
                    render={({ field }) => (
                      <FormItem className="min-w-0">
                        <FormLabel className="flex items-center gap-1.5 text-[var(--sc-ivory-soft)]"><Clock className="h-4 w-4" /> Birth time <span className="ml-auto text-[11px] font-normal text-[var(--sc-stone)]">optional when unknown</span></FormLabel>
                        <FormControl><Input {...field} className={`${inputClass} min-w-0 max-w-full`} type="time" data-testid="input-birth-time" /></FormControl>
                        <FormMessage />
                        <FormDescription className="text-xs leading-5 text-[var(--sc-stone)]">Leave this blank if you do not know it. Exact time unlocks time-sensitive calculation candidates; it is never invented.</FormDescription>
                      </FormItem>
                    )}
                  />
                </div>
                  </>
                )}

                {step === 2 && (
                  <>


                <FormField
                  control={form.control}
                  name="birthLocation"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-1.5 text-[var(--sc-ivory-soft)]"><MapPin className="h-4 w-4" /> Birth location</FormLabel>
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <FormControl><Input {...field} onChange={(event) => {
                          if (event.target.value !== field.value) {
                            clearLocationEvidence();
                            setLocationStatus("Birthplace changed. Resolve it again or choose a date-only reading.");
                          }
                          field.onChange(event);
                        }} className={inputClass} placeholder="Nearest known city, state/province, country" data-testid="input-birth-location" /></FormControl>
                        <button type="button" className="flex h-12 items-center justify-center rounded-xl border border-[var(--sc-line-gold)] bg-[rgba(217,182,111,.06)] px-5 text-sm font-semibold text-[var(--sc-gold-bright)] transition hover:bg-[rgba(217,182,111,.12)] disabled:opacity-60" onClick={resolveLocation} disabled={isLocating} aria-busy={isLocating} data-testid="button-location-lookup">
                          {isLocating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <MapPin className="mr-2 h-4 w-4" />}Use birthplace
                        </button>
                      </div>
                      <FormMessage />
                      <p role="status" aria-live="polite" id="birthplace-resolution-status" data-testid="birthplace-resolution-status" className="text-xs leading-5 text-[var(--sc-ivory-soft)]">{locationStatus}</p>
                      {proposedPlace && (
                        <div className="rounded-xl border border-[var(--sc-line-gold)] p-3 space-y-2" data-testid="birthplace-confirmation">
                          <p className="text-sm font-medium text-[var(--sc-ivory)]">{proposedPlace.normalizedPlace}</p>
                          <p className="text-xs text-[var(--sc-stone)]">{proposedPlace.timezone}</p>
                          <div className="flex flex-wrap gap-2">
                            <button type="button" className="sc-button-primary min-h-12" onClick={() => applyLocation(proposedPlace)}>Confirm birthplace</button>
                            <button type="button" className="sc-button-secondary min-h-12" onClick={() => {
                              clearLocationEvidence();
                              setLocationStatus("Location not confirmed. Refine the city, region and country, or enter details manually.");
                            }}>Not the right place</button>
                          </div>
                        </div>
                      )}
                      <FormDescription className="text-xs leading-5 text-[var(--sc-stone)]">
                        Enter a known city, region and country. Built-in cities resolve on-device; other lookups send only the place text. Confirm the result, or enter details manually below. Your device location is never substituted.
                      </FormDescription>
                    </FormItem>
                  )}
                />

                <details className="group rounded-2xl border border-[var(--sc-line)] bg-black/15 p-4 sm:p-5">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-[var(--sc-ivory)]">Advanced accuracy details</p>
                      <p className="mt-1 text-xs text-[var(--sc-stone)]">Usually filled automatically when you resolve the birthplace.</p>
                    </div>
                    <span className="flex items-center gap-1.5 rounded-full border border-[var(--sc-line)] bg-white/[0.03] px-2.5 py-1 text-[11px] font-medium text-[var(--sc-stone)]"><Database className="h-3.5 w-3.5" /> optional</span>
                  </summary>
                  <div className="mt-5 border-t border-[var(--sc-line)] pt-5">
                    <p className="mb-4 text-xs leading-5 text-[var(--sc-stone)]">
                      Review the resolved values or enter known birth-site coordinates and timezone manually. Empty fields remain unknown.
                    </p>
                    <div className="grid gap-4 sm:grid-cols-3">
                      <FormField control={form.control} name="latitude" render={({ field }) => (<FormItem><FormLabel className="text-xs text-[var(--sc-stone)]">Latitude</FormLabel><FormControl><Input {...field} onChange={(event) => updateManualLocationValue(field.onChange, event.target.value)} className={inputClass} placeholder="e.g. 40.7128" /></FormControl><FormMessage /></FormItem>)} />
                      <FormField control={form.control} name="longitude" render={({ field }) => (<FormItem><FormLabel className="text-xs text-[var(--sc-stone)]">Longitude</FormLabel><FormControl><Input {...field} onChange={(event) => updateManualLocationValue(field.onChange, event.target.value)} className={inputClass} placeholder="e.g. -74.0060" /></FormControl><FormMessage /></FormItem>)} />
                      <FormField control={form.control} name="timezone" render={({ field }) => (<FormItem><FormLabel className="text-xs text-[var(--sc-stone)]">Birth-place timezone</FormLabel><FormControl><Input {...field} onChange={(event) => updateManualLocationValue(field.onChange, event.target.value)} className={inputClass} placeholder="e.g. America/New_York" /></FormControl><FormMessage /></FormItem>)} />
                    </div>
                  </div>
                </details>
                {birthTime && !isValidIanaTimezone(timezone) && !isLocating && !proposedPlace && (
                  <div className="space-y-3 rounded-xl border border-[var(--sc-line)] p-4" data-testid="timezone-required-guidance">
                    <p className="text-sm text-[var(--sc-ivory-soft)]">A timed chart needs a birth-place timezone. Resolve the city, enter it manually, or explicitly omit the time and continue.</p>
                    <button type="button" className="sc-button-secondary min-h-12" onClick={async () => {
                      form.setValue("birthTime", "", { shouldDirty: true, shouldValidate: true });
                      setVerifyOnline(false);
                      await advanceStep();
                    }}>Continue with date only</button>
                  </div>
                )}

                  </>
                )}

                {step === 3 && (
                  <>
                <div className={`rounded-2xl border p-4 ${exactChartInputsReady ? "border-[rgba(114,216,197,.28)] bg-[rgba(114,216,197,.05)]" : "border-[var(--sc-line)] bg-white/[0.02]"}`} data-testid="chart-input-readiness" role="status" aria-live="polite">
                  <div className="flex gap-3">
                    <ShieldCheck className={`mt-0.5 h-5 w-5 shrink-0 ${exactChartInputsReady ? "text-[var(--sc-teal)]" : "text-[var(--sc-stone)]"}`} />
                    <div>
                      <p className="text-sm font-semibold text-[var(--sc-ivory)]">
                        {exactChartInputsReady ? "Chart calculation inputs are ready" : "Chart input status"}
                      </p>
                      <p className="mt-1 text-xs leading-5 text-[var(--sc-stone)]">
                        {exactChartInputsReady
                          ? "You supplied birth time, birth-place timezone, latitude, and longitude. Soul Codex can calculate Moon and Rising candidates. Online verification checks the calculations against the supplied details; a city reference point is not an exact birth site."
                          : birthTime
                            ? "Planetary zodiac positions can still be calculated when the birth instant is known, but Ascendant, houses, Midheaven, and other location-sensitive geometry require the birthplace timezone and coordinates. Add the nearest known city to unlock those layers."
                            : "With birth time unknown, Soul Codex can use a full-day range sweep when the birth-place timezone is known. Stable placements may be used with range provenance; changing placements branch by time window. Missing location/timezone stays unavailable rather than guessed."}
                      </p>
                    </div>
                  </div>
                </div>

                <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-[var(--sc-line-gold)] bg-[rgba(217,182,111,.045)] p-4" htmlFor="verify-online">
                  <input
                    id="verify-online"
                    data-testid="checkbox-online-verification"
                    type="checkbox"
                    checked={verifyOnline}
                    disabled={!onlineEvidenceInputsReady}
                    onChange={(event) => setVerifyOnline(event.target.checked)}
                    aria-describedby="verify-online-description"
                    className="mt-1 h-6 w-6 accent-[var(--sc-gold)] disabled:opacity-40"
                  />
                  <span>
                    <span className="block text-sm font-semibold text-[var(--sc-ivory)]">Verify supported placements online after creation</span>
                    <span id="verify-online-description" className="mt-1 block text-xs leading-5 text-[var(--sc-stone)]">
                      {onlineEvidenceInputsReady
                        ? "Optional. Soul Codex sends only birth date, optional birth time, birthplace timezone, and available coordinates to the evidence endpoint. Unknown time triggers a full-day range analysis; missing coordinates keep location-sensitive layers unavailable. It does not create a server profile or invoke AI generation for this check."
                        : "Add the birthplace timezone—usually by resolving the nearest known birth city—before online evidence analysis can run. Soul Codex will not substitute your device timezone or a default city."}
                      {" "}Leave this off to keep profile creation entirely on-device.
                    </span>
                  </span>
                </label>

                <button type="submit" className="sc-button-primary h-14 w-full justify-center text-[15px] disabled:cursor-not-allowed disabled:opacity-40" disabled={isCreating} aria-busy={isCreating} data-testid="button-create-profile">
                  {isCreating ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Building your Codex...</> : <>Create my Soul Codex <ArrowRight className="ml-2 h-4 w-4" /></>}
                </button>
                  </>
                )}

                <div className="flex flex-col-reverse gap-3 border-t border-[var(--sc-line)] pt-2 sm:flex-row sm:justify-between">
                  {step > 1 ? (
                    <button
                      type="button"
                      className="sc-button-secondary justify-center"
                      onClick={() => setStep((step - 1) as 1 | 2 | 3)}
                    >
                      Back
                    </button>
                  ) : <span />}
                  {step < 3 ? (
                    <button
                      type="button"
                      className="sc-button-primary justify-center disabled:cursor-not-allowed disabled:opacity-40"
                      aria-describedby={step === 2 && (isLocating || proposedPlace) ? "birthplace-resolution-status" : undefined}
                      onClick={() => void advanceStep()}
                      disabled={step === 2 && (isLocating || Boolean(proposedPlace))}
                      data-testid="button-onboarding-next"
                    >
                      Continue <ArrowRight className="ml-2 h-4 w-4" />
                    </button>
                  ) : null}
                </div>
              </form>
            </Form>
          </div>

          <aside className="space-y-4 lg:sticky lg:top-28 lg:self-start">
            <div className="sc-panel p-5">
              <div className="mb-4 flex items-center gap-3">
                <div className="sc-icon-well" style={{ color: "var(--sc-teal)" }}><ShieldCheck className="h-5 w-5" /></div>
                <div><p className="font-semibold text-[var(--sc-ivory)]">Local first</p><p className="text-xs text-[var(--sc-stone)]">Your reading does not wait on the cloud.</p></div>
              </div>
              <div className="space-y-3 text-sm text-[var(--sc-stone)]">
                {["Generated on this device", "Offline copy stays available", "Online verification is opt-in"].map((item) => <div key={item} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--sc-teal)]" /><span>{item}</span></div>)}
              </div>
            </div>
            <div className="sc-panel p-5">
              <p className="sc-eyebrow mb-2">Accuracy rule</p>
              <p className="font-serif text-xl font-medium leading-snug text-[var(--sc-ivory)]">Unknown is a status, not a result.</p>
              <p className="mt-3 text-sm leading-6 text-[var(--sc-stone)]">
                Complete inputs should become calculable. A calculated candidate should become visible as a candidate. Only independently verified evidence becomes a chart fact used as verified evidence.
              </p>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
