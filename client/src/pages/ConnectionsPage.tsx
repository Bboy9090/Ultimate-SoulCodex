import {AstralSeal} from "@/components/SoulAtlasInstruments";
import { FormEvent, useEffect, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { circleInviteOriginForRuntime } from "@/lib/soulCircleClient";
import { Link } from "wouter";
import { BookOpen, HeartHandshake, LockKeyhole, Mail, MessageCircle, PlusCircle, Search, Share2, UserRoundPlus } from "lucide-react";
import Navigation from "@/components/navigation";
import SoulCircleEntryCard from "@/components/SoulCircleEntryCard";
import { SoulInteractive, SoulReveal, SoulStagger, SoulStaggerItem } from "@/components/SoulMotion";
import { ATLAS_SIGNS, type AtlasSign } from "@/lib/astrologyAtlas";
import {
  CONNECTION_PLACEMENT_KEYS,
  CONNECTION_RELATIONSHIPS,
  buildSoulCodexInvite,
  connectionComparableSunSign,
  compatibilityLink,
  connectionProfileSummary,
  connectionPlacementReflection,
  deriveConnectionSunSignFromBirthDate,
  hasComparableConnectionData,
  loadConnections,
  placementLabel,
  relationshipLabel,
  removeConnection,
  saveConnection,
  updateConnection,
  saveImportedContacts,
  searchConnections,
  type ConnectionPlacement,
  type ConnectionPlacementKey,
  type ConnectionRelationship,
  type SavedConnection,
} from "@/lib/connectionRepository";

export default function ConnectionsPage() {
  const [connections, setConnections] = useState<SavedConnection[]>([]);
  const [name, setName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [relationship, setRelationship] = useState<ConnectionRelationship>("friend");
  const [birthDate, setBirthDate] = useState("");
  const [sunSign, setSunSign] = useState<AtlasSign | "">("");
  const [placementKey, setPlacementKey] = useState<ConnectionPlacementKey>("moon");
  const [placementSign, setPlacementSign] = useState<AtlasSign | "">("");
  const [placementHouse, setPlacementHouse] = useState<number | "">("");
  const [placements, setPlacements] = useState<ConnectionPlacement[]>([]);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [contactStatus, setContactStatus] = useState("");
  const [inviteStatus, setInviteStatus] = useState("");
  const visibleConnections = searchConnections(connections, search);
  const inviteOrigin = circleInviteOriginForRuntime(typeof window === "undefined" ? "" : window.location.origin, Capacitor.isNativePlatform(), import.meta.env?.VITE_API_URL);
  const derivedSunSign = (() => {
    try { return birthDate ? deriveConnectionSunSignFromBirthDate(birthDate) : ""; }
    catch { return ""; }
  })();
  useEffect(() => {
    const refresh = () => {
      try { setConnections(loadConnections()); }
      catch { setError("Saved people could not be opened on this device."); }
    };
    refresh();
    window.addEventListener("storage", refresh);
    window.addEventListener("soulcodex:connections-updated", refresh);
    return () => { window.removeEventListener("storage", refresh); window.removeEventListener("soulcodex:connections-updated", refresh); };
  }, []);
  function addPlacement() {
    if (!placementSign) { setError("Choose the sign you actually know. If the house is unknown, leave it blank."); return; }
    setError("");
    const next = { key: placementKey, sign: placementSign, ...(placementHouse === "" ? {} : { house: placementHouse }) };
    setPlacements(current => [...current.filter(row => row.key !== placementKey), next]);
    setPlacementSign(""); setPlacementHouse("");
  }
  function removePlacement(key: ConnectionPlacementKey) {
    setPlacements(current => current.filter(row => row.key !== key));
  }
  function resetEditor() {
    setEditingId(null); setName(""); setPhone(""); setEmail(""); setRelationship("friend"); setBirthDate(""); setSunSign("");
    setPlacements([]); setPlacementSign(""); setPlacementHouse(""); setPlacementKey("moon"); setContactStatus(""); setError("");
  }
  function editConnection(connection: SavedConnection) {
    setEditingId(connection.id); setName(connection.name); setPhone(connection.phone ?? ""); setEmail(connection.email ?? "");
    setRelationship(connection.relationship ?? "friend"); setBirthDate(connection.birthDate ?? "");
    const oldDerived = connection.birthDate ? deriveConnectionSunSignFromBirthDate(connection.birthDate) : undefined;
    // An old date-derived value is not a manually confirmed fallback for a new birthday.
    setSunSign(connection.sunSign === oldDerived ? "" : connection.sunSign ?? "");
    setPlacements(connection.placements ?? []); setPlacementKey("moon"); setPlacementSign(""); setPlacementHouse(""); setError("");
    requestAnimationFrame(() => nameInput.current?.focus());
  }
  function submit(event: FormEvent) {
    event.preventDefault(); setError("");
    try {
      const input = { name, phone, email, relationship, birthDate, sunSign, placements };
      const updated = editingId ? updateConnection(editingId, input) : saveConnection(input);
      const message = editingId ? "Person updated on this device." : "Person saved on this device.";
      setConnections(updated); resetEditor(); setContactStatus(message);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "This person could not be saved."); }
  }
  async function importContact() {
    setError("");
    setContactStatus("");
    try {
      // Keep the native contacts bridge out of the initial People route chunk.
      // It is loaded only after an explicit user gesture so a plugin/bootstrap
      // problem cannot block the entire People page from rendering.
      const { pickConnectionContacts } = await import("@/lib/deviceContactPicker");
      const result = await pickConnectionContacts();
      if (result.status === "unsupported") {
      setContactStatus("This device or browser does not expose contact picking here. You can still type a name or phone number manually.");
      return;
      }
      if (result.status === "cancelled") {
        setContactStatus("Contact import cancelled.");
        return;
      }
      if (result.contacts.length === 1) {
        const [contact] = result.contacts;
        setName(contact.name ?? "");
        setPhone(contact.phone ?? "");
        setEmail(contact.email ?? "");
        setContactStatus("Contact loaded locally. Add only the chart facts you actually know, then save.");
        return;
      }
      const next = saveImportedContacts(result.contacts, relationship);
      setConnections(next);
      setContactStatus(`${result.contacts.length} selected contacts were reviewed; new contacts with a phone or email were saved only on this device.`);
    } catch (cause) {
      setContactStatus("Contact import could not complete. Check the device contact permission and try again.");
    }
  }
  async function shareInvite(connection: SavedConnection) {
    setInviteStatus("");
    if (!inviteOrigin) { setInviteStatus("Invite links are not available in this build. Open the web app to send one."); return; }
    const invite = buildSoulCodexInvite(connection, inviteOrigin);
    const shareData = { title: "Join me on Soul Codex", text: invite.text, url: invite.url };
    try {
      if (typeof navigator.share === "function" && (typeof navigator.canShare !== "function" || navigator.canShare(shareData))) {
        await navigator.share(shareData);
        setInviteStatus(`Invite prepared for ${connection.name}.`);
        return;
      }
      await navigator.clipboard.writeText(invite.text);
      setInviteStatus(`Invite copied for ${connection.name}. Choose Text or Email to address it directly.`);
    } catch (cause) {
      if (cause instanceof Error && cause.name === "AbortError") return;
      setInviteStatus("The share sheet was unavailable. Use the Text or Email invite button when shown.");
    }
  }
  return <div className="sc-app-shell"><Navigation /><main className="sc-page mx-auto max-w-4xl pb-24">
    <SoulReveal>
    <header className="sca-stage mb-7 border border-[var(--sc-line-gold)] p-6 sm:p-9"><AstralSeal kind="connection"/><p className="sc-eyebrow">Connections</p><h1 className="sc-display mt-4 text-4xl sm:text-6xl">Your people. Their consent.</h1><p className="sc-lede mt-4">Save people locally or invite them to join a consent-based Soul Circle. Compare only the chart details you actually have.</p></header>
    <SoulCircleEntryCard />
    </SoulReveal>
    <SoulReveal>
    <section className="sc-panel p-5"><div className="flex gap-3"><LockKeyhole className="mt-1 h-5 w-5 shrink-0 text-[var(--sc-teal)]"/><div><h2 className="font-semibold">Contacts stay on this device</h2><p className="mt-1 text-sm leading-6 text-[var(--sc-stone)]">Soul Codex opens the device contact picker only after you tap Import. Selected names, phone numbers, and emails remain in local app storage and are not uploaded for account matching. A person is never labeled as a member or chart source until they deliberately share their own Soul Codex card.</p></div></div></section>
    </SoulReveal>
    <SoulReveal>
    <form onSubmit={submit} className="sc-panel mt-5 p-5"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-serif text-2xl">{editingId ? "Edit saved person" : "Add a person"}</h2>{editingId ? <button type="button" className="sc-button-secondary" onClick={resetEditor}>Cancel edit</button> : <button type="button" className="sc-button-ghost min-h-11" onClick={()=>void importContact()}><UserRoundPlus className="mr-2 h-4 w-4"/>Choose contacts</button>}</div>{contactStatus&&<p role="status" className="mt-3 text-sm text-[var(--sc-stone)]">{contactStatus}</p>}<div className="mt-4 grid gap-4 sm:grid-cols-2"><label><span className="block text-sm font-semibold">Name or nickname</span><input ref={nameInput} value={name} maxLength={80} onChange={event=>setName(event.target.value)} className="mt-2 min-h-12 w-full rounded-xl border border-[var(--sc-line)] bg-white/[0.025] px-3" required /></label><label><span className="block text-sm font-semibold">Relationship</span><select value={relationship} onChange={event=>setRelationship(event.target.value as ConnectionRelationship)} className="mt-2 min-h-12 w-full rounded-xl border border-[var(--sc-line)] bg-[var(--sc-bg,#100b19)] px-3">{CONNECTION_RELATIONSHIPS.map(value=><option key={value} value={value}>{relationshipLabel(value)}</option>)}</select></label><label><span className="block text-sm font-semibold">Phone number</span><input value={phone} inputMode="tel" maxLength={32} onChange={event=>setPhone(event.target.value)} className="mt-2 min-h-12 w-full rounded-xl border border-[var(--sc-line)] bg-white/[0.025] px-3" placeholder="Optional, local only" /></label><label><span className="block text-sm font-semibold">Email</span><input value={email} type="email" maxLength={254} onChange={event=>setEmail(event.target.value)} className="mt-2 min-h-12 w-full rounded-xl border border-[var(--sc-line)] bg-white/[0.025] px-3" placeholder="Optional, local only" /></label><label><span className="block text-sm font-semibold">Birthday</span><input value={birthDate} type="date" onChange={event=>{setBirthDate(event.target.value); setSunSign("");}} className="mt-2 min-h-12 w-full rounded-xl border border-[var(--sc-line)] bg-white/[0.025] px-3" /></label><label><span className="block text-sm font-semibold">Sun fallback</span><select value={sunSign} onChange={event=>setSunSign(event.target.value as AtlasSign | "")} className="mt-2 min-h-12 w-full rounded-xl border border-[var(--sc-line)] bg-[var(--sc-bg,#100b19)] px-3" disabled={Boolean(derivedSunSign)}><option value="">{derivedSunSign ? `Derived: ${derivedSunSign}` : "Unknown / not entered"}</option>{ATLAS_SIGNS.map(sign=><option key={sign}>{sign}</option>)}</select></label><button className="sc-button-primary self-end" type="submit"><UserRoundPlus className="mr-2 h-4 w-4"/>{editingId ? "Save changes" : "Save"}</button></div>
      <div className="mt-6 rounded-xl border border-[var(--sc-line)] p-4">
        <div className="flex gap-3"><BookOpen className="mt-1 h-5 w-5 shrink-0 text-[var(--sc-gold)]"/><div><h3 className="font-semibold">Optional friend chart placements</h3><p className="mt-1 text-sm leading-6 text-[var(--sc-stone)]">Add a known sign, such as Moon in Virgo. Include the house only if you know it. These are manually saved chart details, not independently verified results.</p></div></div>
        <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_120px_auto]">
          <label><span className="block text-sm font-semibold">Planet or point</span><select value={placementKey} onChange={event=>setPlacementKey(event.target.value as ConnectionPlacementKey)} className="mt-2 min-h-12 w-full rounded-xl border border-[var(--sc-line)] bg-[var(--sc-bg,#100b19)] px-3">{CONNECTION_PLACEMENT_KEYS.map(key=><option key={key} value={key}>{placementLabel(key)}</option>)}</select></label>
          <label><span className="block text-sm font-semibold">Sign</span><select aria-label="Friend chart sign" value={placementSign} onChange={event=>setPlacementSign(event.target.value as AtlasSign | "")} className="mt-2 min-h-12 w-full rounded-xl border border-[var(--sc-line)] bg-[var(--sc-bg,#100b19)] px-3"><option value="">Choose a known sign</option>{ATLAS_SIGNS.map(sign=><option key={sign}>{sign}</option>)}</select></label>
          <label><span className="block text-sm font-semibold">House (optional)</span><select aria-label="Friend chart house" value={placementHouse} onChange={event=>setPlacementHouse(event.target.value ? Number(event.target.value) : "")} className="mt-2 min-h-12 w-full rounded-xl border border-[var(--sc-line)] bg-[var(--sc-bg,#100b19)] px-3"><option value="">Unknown / not entered</option>{Array.from({length:12},(_,i)=><option key={i+1} value={i+1}>{i+1}</option>)}</select></label>
          <button type="button" className="sc-button-ghost min-h-11 self-end" onClick={addPlacement}><PlusCircle className="mr-2 h-4 w-4"/>Add</button>
        </div>
        {placements.length>0&&<ul className="mt-4 grid gap-2">{placements.map(row=><li key={row.key} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--sc-line)] px-3 py-2 text-sm"><span>{placementLabel(row.key)} in {row.sign} · {row.house === undefined ? "House unknown" : `House ${row.house}`}</span><button type="button" className="text-[var(--sc-stone)] underline-offset-4 hover:underline" onClick={()=>removePlacement(row.key)}>Remove</button></li>)}</ul>}
      </div>
      {error&&<p role="alert" className="mt-3 text-sm">{error}</p>}</form>
    </SoulReveal>
    <SoulReveal>
    <section className="mt-6" aria-labelledby="saved-connections"><div className="mb-3 flex items-end justify-between"><h2 id="saved-connections" className="font-serif text-3xl">Saved people</h2><span className="text-sm text-[var(--sc-stone)]">{connections.length}/100</span></div>
      <label className="mb-4 block"><span className="block text-sm font-semibold">Search friends and family</span><span className="mt-2 flex min-h-12 items-center rounded-xl border border-[var(--sc-line)] bg-white/[0.025] px-3"><Search className="mr-2 h-4 w-4 text-[var(--sc-stone)]"/><input value={search} onChange={event=>setSearch(event.target.value)} className="min-h-10 flex-1 bg-transparent outline-none" placeholder="Search by name, phone, email, relationship, or Sun sign" /></span></label>
      {inviteStatus&&<p role="status" className="mb-4 text-sm text-[var(--sc-stone)]">{inviteStatus}</p>}
      {!inviteOrigin && connections.length > 0 && <p role="status" className="mb-3 text-sm text-[var(--sc-stone)]">Invite links are unavailable in this build. Saved people and comparisons still work on this device.</p>}
      {connections.length===0?<div className="sc-panel p-6 text-center"><HeartHandshake className="mx-auto h-8 w-8 text-[var(--sc-gold)]"/><p className="mt-3">No one is saved on this device yet.</p></div>:visibleConnections.length===0?<div className="sc-panel p-6 text-center"><p>No saved person matches that search.</p></div>:<SoulStagger className="grid gap-3" role="list">{visibleConnections.map(connection=>{const comparableSun=connectionComparableSunSign(connection);const canCompare=hasComparableConnectionData(connection);const invite=inviteOrigin ? buildSoulCodexInvite(connection,inviteOrigin) : null;return <SoulStaggerItem key={connection.id}><SoulInteractive><div role="listitem" className="sc-panel p-4"><div className="flex flex-wrap items-start justify-between gap-4"><div><strong className="text-lg">{connection.name}</strong><p className="text-sm text-[var(--sc-stone)]">{relationshipLabel(connection.relationship)} · {comparableSun ? `${comparableSun} Sun` : "Sun unknown"} · {canCompare ? "chart details saved" : "invite for chart sharing"}{connection.phone ? ` · ${connection.phone}` : ""}{connection.email ? ` · ${connection.email}` : ""}</p><p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--sc-stone)]">{connectionProfileSummary(connection)}</p></div><div className="flex flex-wrap gap-2">{canCompare?<Link className="sc-button-primary" href={compatibilityLink(connection)}>Compare</Link>:<span className="sc-button-ghost opacity-60" aria-disabled="true">Chart not shared yet</span>}{invite?.smsHref&&<a className="sc-button-ghost" href={invite.smsHref}><MessageCircle className="mr-2 h-4 w-4"/>Text invite</a>}{invite?.emailHref&&<a className="sc-button-ghost" href={invite.emailHref}><Mail className="mr-2 h-4 w-4"/>Email invite</a>}<button type="button" className="sc-button-ghost" onClick={()=>void shareInvite(connection)} disabled={!inviteOrigin}><Share2 className="mr-2 h-4 w-4"/>Invite</button><button type="button" className="sc-button-secondary" onClick={()=>editConnection(connection)} aria-label={`Edit ${connection.name}`}>Edit</button><button type="button" className="sc-button-ghost" onClick={()=>{if(window.confirm(`Remove ${connection.name} from saved people on this device?`)) {try {setConnections(removeConnection(connection.id)); if(editingId===connection.id) resetEditor();} catch {setError("The person could not be removed.");}}}} aria-label={`Remove ${connection.name}`}>Remove</button></div></div>{connection.placements&&connection.placements.length>0?<div className="mt-4 grid gap-3">{connection.placements.map(row=>{const meaning=connectionPlacementReflection(row);return <article key={row.key} className="rounded-xl border border-[var(--sc-line)] p-3"><h3 className="font-semibold">{placementLabel(row.key)} in {row.sign} · {row.house === undefined ? "House unknown" : `House ${row.house}`}</h3><p className="mt-2 text-sm leading-6 text-[var(--sc-stone)]">{meaning.synthesis}</p><p className="mt-2 text-sm leading-6"><span className="font-semibold">Reflection:</span> {meaning.question}</p></article>;})}</div>:<p className="mt-4 text-sm text-[var(--sc-stone)]">No chart placements are saved for this person yet. Send an invite so they can join and deliberately share a revocable Soul Codex card; missing chart facts remain unknown.</p>}</div></SoulInteractive></SoulStaggerItem>;})}</SoulStagger>}
    </section>
    </SoulReveal>
  </main></div>;
}
