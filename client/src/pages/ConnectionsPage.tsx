import {AstralSeal} from "@/components/SoulAtlasInstruments";
import { FormEvent, useEffect, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { circleInviteOriginForRuntime } from "@/lib/soulCircleClient";
import { Link } from "wouter";
import { BookOpen, ChevronLeft, ChevronRight, HeartHandshake, LockKeyhole, Mail, MessageCircle, PlusCircle, Search, Share2, UserRoundPlus } from "lucide-react";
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
  const [loaded, setLoaded] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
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
  const [inviteStatus, setInviteStatus] = useState<{ id: string; message: string } | null>(null);
  const visibleConnections = searchConnections(connections, search);
  const selected = visibleConnections.find(row => row.id === selectedId) ?? visibleConnections[0];
  const selectedIndex = selected ? visibleConnections.findIndex(row => row.id === selected.id) : -1;
  const showEditor = loaded && (connections.length === 0 || editorOpen);
  const rosterRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Scroll only the roster, not the page, when the arrow selects someone off-screen.
    const roster = rosterRef.current;
    const current = roster?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!roster || !current) return;
    const bounds = roster.getBoundingClientRect();
    const row = current.getBoundingClientRect();
    if (row.top < bounds.top) roster.scrollTop -= bounds.top - row.top;
    else if (row.bottom > bounds.bottom) roster.scrollTop += row.bottom - bounds.bottom;
  }, [selected?.id, visibleConnections.length]);
  const editorRef = useRef<HTMLFormElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const focusOnEditorOpen = useRef(false);
  function focusEditor() {
    requestAnimationFrame(() => {
      editorRef.current?.scrollIntoView({ block: "center", behavior: "instant" });
      nameInput.current?.focus({ preventScroll: true });
    });
  }
  useEffect(() => {
    // The editor may not exist yet when its opener is activated. Focus only
    // after the render that creates it, never a stale or absent input.
    if (showEditor && focusOnEditorOpen.current) {
      focusOnEditorOpen.current = false;
      focusEditor();
    }
  }, [showEditor]);
  function selectPerson(id: string) {
    setSelectedId(id); setInviteStatus(null);
  }
  function stepPerson(delta: number) {
    const row = visibleConnections[selectedIndex + delta];
    if (row) selectPerson(row.id);
  }
  const inviteOrigin = circleInviteOriginForRuntime(typeof window === "undefined" ? "" : window.location.origin, Capacitor.isNativePlatform(), import.meta.env?.VITE_API_URL);
  const derivedSunSign = (() => {
    try { return birthDate ? deriveConnectionSunSignFromBirthDate(birthDate) : ""; }
    catch { return ""; }
  })();
  useEffect(() => {
    const refresh = () => {
      try { setConnections(loadConnections()); }
      catch { setError("Saved people could not be opened on this device."); }
      finally { setLoaded(true); }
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
  function openEditor() {
    resetEditor(); focusOnEditorOpen.current = true; setEditorOpen(true);
  }
  function closeEditor() {
    resetEditor(); setEditorOpen(false);
    requestAnimationFrame(() => addButton.current?.focus());
  }
  function editConnection(connection: SavedConnection) {
    setEditorOpen(true); selectPerson(connection.id);
    setEditingId(connection.id); setName(connection.name); setPhone(connection.phone ?? ""); setEmail(connection.email ?? "");
    setRelationship(connection.relationship ?? "friend"); setBirthDate(connection.birthDate ?? "");
    const oldDerived = connection.birthDate ? deriveConnectionSunSignFromBirthDate(connection.birthDate) : undefined;
    // An old date-derived value is not a manually confirmed fallback for a new birthday.
    setSunSign(connection.sunSign === oldDerived ? "" : connection.sunSign ?? "");
    setPlacements(connection.placements ?? []); setPlacementKey("moon"); setPlacementSign(""); setPlacementHouse(""); setError("");
    if (showEditor) focusEditor(); else focusOnEditorOpen.current = true;
  }
  function submit(event: FormEvent) {
    event.preventDefault(); setError("");
    try {
      const input = { name, phone, email, relationship, birthDate, sunSign, placements };
      const updated = editingId ? updateConnection(editingId, input) : saveConnection(input);
      const message = editingId ? "Person updated on this device." : "Person saved on this device.";
      setConnections(updated);
      setSelectedId(editingId ?? updated[0]?.id ?? null);
      setSearch(""); resetEditor(); setEditorOpen(false); setContactStatus(message);
      requestAnimationFrame(() => addButton.current?.focus());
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
      setConnections(next); setSearch(""); setSelectedId(next[0]?.id ?? null);
      setContactStatus(`${result.contacts.length} selected contacts were reviewed; new contacts with a phone or email were saved only on this device.`);
    } catch (cause) {
      setContactStatus("Contact import could not complete. Check the device contact permission and try again.");
    }
  }
  async function shareInvite(connection: SavedConnection) {
    setInviteStatus(null);
    const reportInvite = (message: string) => setInviteStatus({ id: connection.id, message });
    if (!inviteOrigin) { reportInvite("Invite links are not available in this build. Open the web app to send one."); return; }
    const invite = buildSoulCodexInvite(connection, inviteOrigin);
    const shareData = { title: "Join me on Soul Codex", text: invite.text, url: invite.url };
    try {
      if (typeof navigator.share === "function" && (typeof navigator.canShare !== "function" || navigator.canShare(shareData))) {
        await navigator.share(shareData);
        reportInvite(`Invite prepared for ${connection.name}.`);
        return;
      }
      await navigator.clipboard.writeText(invite.text);
      reportInvite(`Invite copied for ${connection.name}. Choose Text or Email to address it directly.`);
    } catch (cause) {
      if (cause instanceof Error && cause.name === "AbortError") return;
      reportInvite("The share sheet was unavailable. Use the Text or Email invite button when shown.");
    }
  }
  return <div className="sc-app-shell"><Navigation /><main className="sc-page mx-auto max-w-4xl pb-24">
    <SoulReveal>
      <header className="sca-stage sc-people-hero mb-3 border border-[var(--sc-line-gold)] p-3 sm:p-5"><AstralSeal kind="connection"/><p className="sc-eyebrow">Connections</p><h1 className="sc-display mt-2 text-3xl sm:text-5xl">Your people. Their consent.</h1><p className="sc-lede mt-2">Explore a connection using only saved or deliberately shared chart details.</p></header>
    </SoulReveal>
    <section aria-labelledby="saved-connections" aria-busy={!loaded} data-testid="people-roster">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div><h2 id="saved-connections" className="font-serif text-2xl">Saved people</h2><p className="text-xs text-[var(--sc-stone)]">{connections.length}/100 · on this device</p></div>
        <button ref={addButton} type="button" className="sc-button-primary min-h-11" disabled={!loaded} aria-expanded={showEditor} aria-controls={showEditor ? "people-editor" : undefined} onClick={showEditor ? focusEditor : openEditor}><UserRoundPlus className="mr-2 h-4 w-4"/>{editingId ? "Go to editor" : "Add person"}</button>
      </div>
      {error && !showEditor && <p role="alert" className="mb-3 text-sm">{error}</p>}
      {contactStatus && !showEditor && <p role="status" className="mb-3 text-sm text-[var(--sc-stone)]">{contactStatus}</p>}
      {connections.length > 0 && <label className="mb-3 block"><span className="block text-sm font-semibold">Search friends and family</span><span className="mt-2 flex min-h-12 items-center rounded-xl border border-[var(--sc-line)] bg-white/[0.025] px-3"><Search className="mr-2 h-4 w-4 shrink-0 text-[var(--sc-stone)]"/><input value={search} onChange={event=>{setSearch(event.target.value); setInviteStatus(null);}} className="min-h-11 min-w-0 flex-1 bg-transparent outline-none" placeholder="Name, relationship, or Sun sign" /></span></label>}
      {!loaded ? <p role="status">Opening saved people…</p> : connections.length===0 ? <div className="sc-panel p-4"><HeartHandshake className="h-6 w-6 text-[var(--sc-gold)]"/><p className="mt-2">No one is saved on this device yet. Add a person below to begin.</p></div> : !selected ? <div className="sc-panel p-4"><p>No saved person matches that search.</p><button type="button" className="sc-button-secondary mt-3 min-h-11" onClick={()=>setSearch("")}>Clear search</button></div> : <>
        <div className="sc-people-deck sc-panel p-3">
          <div className="flex items-center justify-between gap-2">
            <button type="button" className="sc-button-secondary sc-people-step" aria-label="Previous saved person" disabled={selectedIndex<=0} onClick={()=>stepPerson(-1)}><ChevronLeft aria-hidden="true" className="h-5 w-5"/></button>
            <p role="status" className="text-center text-sm text-[var(--sc-stone)]">{selectedIndex+1} of {visibleConnections.length} people</p>
            <button type="button" className="sc-button-secondary sc-people-step" aria-label="Next saved person" disabled={selectedIndex>=visibleConnections.length-1} onClick={()=>stepPerson(1)}><ChevronRight aria-hidden="true" className="h-5 w-5"/></button>
          </div>
          <div ref={rosterRef} className="sc-people-roster mt-2"><SoulStagger role="list" className="space-y-1" aria-label="Choose a saved person">
            {visibleConnections.map(connection=><SoulStaggerItem role="listitem" key={connection.id}><button type="button" aria-pressed={selected.id===connection.id} data-testid={`people-select-${connection.id}`} className="sc-people-choice" onClick={()=>selectPerson(connection.id)}><span className="sc-people-monogram" aria-hidden="true">{Array.from(connection.name.trim())[0]?.toUpperCase()}</span><span className="min-w-0 flex-1 text-left"><strong className="block break-words">{connection.name}</strong><span className="block text-xs text-[var(--sc-stone)]">{relationshipLabel(connection.relationship)} · {hasComparableConnectionData(connection) ? "Saved chart details" : "Chart unknown"}</span></span>{selected.id===connection.id && <span className="sc-people-current">Selected</span>}</button></SoulStaggerItem>)}
          </SoulStagger></div>
        </div>
        <SoulReveal key={selected.id} className="mt-3">
          <SoulInteractive><article className="sc-people-detail sc-panel p-4" data-testid="people-selected-detail">
            <p className="sc-eyebrow">Local connection</p><h3 className="mt-1 break-words font-serif text-3xl" data-testid="people-selected-name">{selected.name}</h3>
            <p className="mt-2 text-sm text-[var(--sc-stone)]">{relationshipLabel(selected.relationship)} · {connectionComparableSunSign(selected) ? `${connectionComparableSunSign(selected)} Sun (saved)` : "Sun unknown"}</p>
            <p className="mt-3 text-sm leading-6">{connectionProfileSummary(selected)}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {hasComparableConnectionData(selected) ? <Link className="sc-button-primary min-h-11" href={compatibilityLink(selected)}>Compare</Link> : <span className="sc-button-ghost opacity-60" aria-disabled="true">Chart not shared yet</span>}
              <button type="button" className="sc-button-secondary min-h-11" onClick={()=>editConnection(selected)} aria-label={`Edit ${selected.name}`} disabled={editorOpen} aria-describedby={editorOpen ? "people-edit-open-note" : undefined}>Edit</button>
              <button type="button" className="sc-button-ghost min-h-11" onClick={()=>void shareInvite(selected)} disabled={!inviteOrigin}><Share2 className="mr-2 h-4 w-4"/>Invite</button>
              <button type="button" className="sc-button-ghost min-h-11" onClick={()=>{if(window.confirm(`Remove ${selected.name} from saved people on this device?`)) {try {setConnections(removeConnection(selected.id)); setSelectedId(null); if(editingId===selected.id) closeEditor();} catch {setError("The person could not be removed.");}}}} aria-label={`Remove ${selected.name}`}>Remove</button>
            </div>
            {selected.placements && selected.placements.length>0 && <div className="mt-4 grid gap-3">{selected.placements.map(row=>{const meaning=connectionPlacementReflection(row);return <article key={row.key} className="rounded-xl border border-[var(--sc-line)] p-3"><h4 className="font-semibold">{placementLabel(row.key)} in {row.sign} · {row.house === undefined ? "House unknown" : `House ${row.house}`}</h4><p className="mt-2 text-sm leading-6 text-[var(--sc-stone)]">{meaning.synthesis}</p><p className="mt-2 text-sm leading-6"><span className="font-semibold">Reflection:</span> {meaning.question}</p></article>;})}</div>}
            {inviteOrigin && (()=>{const invite=buildSoulCodexInvite(selected,inviteOrigin);return <div className="mt-3 flex flex-wrap gap-2">{invite.smsHref&&<a className="sc-button-ghost min-h-11" href={invite.smsHref}><MessageCircle className="mr-2 h-4 w-4"/>Text invite</a>}{invite.emailHref&&<a className="sc-button-ghost min-h-11" href={invite.emailHref}><Mail className="mr-2 h-4 w-4"/>Email invite</a>}</div>;})()}
            {!inviteOrigin && <p className="mt-3 text-xs text-[var(--sc-stone)]">Invite links are unavailable in this build. Local comparison still works.</p>}
            {inviteStatus?.id===selected.id&&<p role="status" className="mt-3 text-sm text-[var(--sc-stone)]">{inviteStatus.message}</p>}
          </article></SoulInteractive>
        </SoulReveal>
      </>}
    </section>
    {showEditor && <SoulReveal>
    <form ref={editorRef} onSubmit={submit} className="sc-panel mt-5 p-5" id="people-editor" data-testid="people-editor"><p id="people-edit-open-note" className="sr-only">Save or cancel the open editor before editing another person.</p><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-serif text-2xl">{editingId ? "Edit saved person" : "Add a person"}</h2>{editorOpen && connections.length > 0 && <button type="button" className="sc-button-secondary" onClick={closeEditor}>{editingId ? "Cancel edit" : "Cancel"}</button>}{!editingId && <button type="button" className="sc-button-ghost min-h-11" onClick={()=>void importContact()}><UserRoundPlus className="mr-2 h-4 w-4"/>Choose contacts</button>}</div><div className="mt-4 grid gap-4 sm:grid-cols-2"><label><span className="block text-sm font-semibold">Name or nickname</span><input ref={nameInput} value={name} maxLength={80} onChange={event=>setName(event.target.value)} className="mt-2 min-h-12 w-full rounded-xl border border-[var(--sc-line)] bg-white/[0.025] px-3" required /></label><label><span className="block text-sm font-semibold">Relationship</span><select value={relationship} onChange={event=>setRelationship(event.target.value as ConnectionRelationship)} className="mt-2 min-h-12 w-full rounded-xl border border-[var(--sc-line)] bg-[var(--sc-bg,#100b19)] px-3">{CONNECTION_RELATIONSHIPS.map(value=><option key={value} value={value}>{relationshipLabel(value)}</option>)}</select></label><details open={Boolean(phone || email) || undefined} className="sm:col-span-2 rounded-xl border border-[var(--sc-line)] p-3"><summary className="min-h-11 cursor-pointer font-semibold">Contact details (optional)</summary><div className="grid gap-3 sm:grid-cols-2"><label><span className="block text-sm font-semibold">Phone number</span><input value={phone} inputMode="tel" maxLength={32} onChange={event=>setPhone(event.target.value)} className="mt-2 min-h-12 w-full rounded-xl border border-[var(--sc-line)] bg-white/[0.025] px-3" placeholder="Optional, local only" /></label><label><span className="block text-sm font-semibold">Email</span><input value={email} type="email" maxLength={254} onChange={event=>setEmail(event.target.value)} className="mt-2 min-h-12 w-full rounded-xl border border-[var(--sc-line)] bg-white/[0.025] px-3" placeholder="Optional, local only" /></label></div></details><label><span className="block text-sm font-semibold">Birthday</span><input value={birthDate} type="date" onChange={event=>{setBirthDate(event.target.value); setSunSign("");}} className="mt-2 min-h-12 w-full rounded-xl border border-[var(--sc-line)] bg-white/[0.025] px-3" /></label><label><span className="block text-sm font-semibold">Sun fallback</span><select value={sunSign} onChange={event=>setSunSign(event.target.value as AtlasSign | "")} className="mt-2 min-h-12 w-full rounded-xl border border-[var(--sc-line)] bg-[var(--sc-bg,#100b19)] px-3" disabled={Boolean(derivedSunSign)}><option value="">{derivedSunSign ? `Derived: ${derivedSunSign}` : "Unknown / not entered"}</option>{ATLAS_SIGNS.map(sign=><option key={sign}>{sign}</option>)}</select></label><button className="sc-button-primary self-end" type="submit"><UserRoundPlus className="mr-2 h-4 w-4"/>{editingId ? "Save changes" : "Save"}</button></div>
      <details className="mt-6 rounded-xl border border-[var(--sc-line)] p-4"><summary className="flex min-h-11 cursor-pointer items-center gap-3 font-semibold"><BookOpen className="h-5 w-5 shrink-0 text-[var(--sc-gold)]"/>Optional friend chart placements</summary><div><p className="mt-1 text-sm leading-6 text-[var(--sc-stone)]">Add a known sign, such as Moon in Virgo. Include the house only if you know it. These are manually saved chart details, not independently verified results.</p></div>
        <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_120px_auto]">
          <label><span className="block text-sm font-semibold">Planet or point</span><select value={placementKey} onChange={event=>setPlacementKey(event.target.value as ConnectionPlacementKey)} className="mt-2 min-h-12 w-full rounded-xl border border-[var(--sc-line)] bg-[var(--sc-bg,#100b19)] px-3">{CONNECTION_PLACEMENT_KEYS.map(key=><option key={key} value={key}>{placementLabel(key)}</option>)}</select></label>
          <label><span className="block text-sm font-semibold">Sign</span><select aria-label="Friend chart sign" value={placementSign} onChange={event=>setPlacementSign(event.target.value as AtlasSign | "")} className="mt-2 min-h-12 w-full rounded-xl border border-[var(--sc-line)] bg-[var(--sc-bg,#100b19)] px-3"><option value="">Choose a known sign</option>{ATLAS_SIGNS.map(sign=><option key={sign}>{sign}</option>)}</select></label>
          <label><span className="block text-sm font-semibold">House (optional)</span><select aria-label="Friend chart house" value={placementHouse} onChange={event=>setPlacementHouse(event.target.value ? Number(event.target.value) : "")} className="mt-2 min-h-12 w-full rounded-xl border border-[var(--sc-line)] bg-[var(--sc-bg,#100b19)] px-3"><option value="">Unknown / not entered</option>{Array.from({length:12},(_,i)=><option key={i+1} value={i+1}>{i+1}</option>)}</select></label>
          <button type="button" className="sc-button-ghost min-h-11 self-end" onClick={addPlacement}><PlusCircle className="mr-2 h-4 w-4"/>Add</button>
        </div>
        {placements.length>0&&<ul className="mt-4 grid gap-2">{placements.map(row=><li key={row.key} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--sc-line)] px-3 py-2 text-sm"><span>{placementLabel(row.key)} in {row.sign} · {row.house === undefined ? "House unknown" : `House ${row.house}`}</span><button type="button" className="text-[var(--sc-stone)] underline-offset-4 hover:underline" onClick={()=>removePlacement(row.key)}>Remove</button></li>)}</ul>}
      </details>
      {error && <p role="alert" className="mt-3 text-sm">{error}</p>}{contactStatus && <p role="status" className="mt-3 text-sm text-[var(--sc-stone)]">{contactStatus}</p>}
      </form>
    </SoulReveal>}
    <div className="mt-5"><SoulCircleEntryCard /></div>
    <section className="sc-panel p-4"><div className="flex gap-3"><LockKeyhole className="mt-1 h-5 w-5 shrink-0 text-[var(--sc-teal)]"/><div><h2 className="font-semibold">Contacts stay on this device</h2><p className="mt-1 text-sm leading-6 text-[var(--sc-stone)]">Soul Codex opens the contact picker only after you choose contacts. Selected names, phone numbers, and emails stay in local storage and are not uploaded for account matching. A person is never labeled as a member or chart source until they deliberately share their own Soul Codex card.</p></div></div></section>
  </main></div>;
}
