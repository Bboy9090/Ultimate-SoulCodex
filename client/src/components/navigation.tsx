import { Link, useLocation } from "wouter";
import {useState} from "react";
import {REALMS,realmForPath} from "../lib/omniverseRealms";
import {
  BookOpen,
  Compass,
  Database,
  Eye,
  HeartHandshake,
  House,
  Menu,
  Orbit,
  Settings,
  Sparkles,
  UserRound,
  UsersRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { useActiveProfile } from "../hooks/useActiveProfile";

function isActive(pathname: string, href: string) {
  if (href.startsWith("/profile/") || href.startsWith("/reading/")) return pathname === href;
  if (href === "/compatibility") return pathname.startsWith("/compatibility");
  if (href === "/connections") return pathname === "/connections" || pathname === "/people" || pathname === "/circle" || pathname.startsWith("/circle/");
  if (href === "/settings") return pathname.startsWith("/settings") || pathname.startsWith("/diagnostics");
  if (href === "/systems") return pathname.startsWith("/systems");
  return pathname === href || pathname.startsWith(`${href}/`);
}

export default function Navigation() {
  const { profile } = useActiveProfile();
  const identityHref = profile?.id ? `/profile/${profile.id}` : "/create";
  const readingHref = profile?.id ? `/reading/${profile.id}` : "/create";
  const [pathname] = useLocation();
  const [menuOpen,setMenuOpen]=useState(false);
  const realm=REALMS[realmForPath(pathname)];

  const primaryLinks = [
    ...(profile ? [{ href: readingHref, label: "Reading", icon: BookOpen }] : []),
    { href: identityHref, label: "Identity", icon: UserRound },
    { href: "/timeline", label: "Timeline", icon: Orbit },
    { href: "/compatibility", label: "Compatibility", icon: HeartHandshake },
    { href: "/connections", label: "People", icon: UsersRound },
    { href: "/systems", label: "Systems", icon: Database },
    { href: "/tools", label: "Tools", icon: Compass },
  ];

  // Profile has its own fixed reading launcher; don't stack two docks.
  // Account/legal/creation routes deliberately retain the normal header only.
  const showDock = Boolean(profile?.id) && ["home", "reading", "timeline", "connection", "systems", "tools"].includes(realmForPath(pathname)) && !menuOpen;
  const dockLinks = [
    { href: "/", label: "Home", icon: House, active: pathname === "/" },
    { href: readingHref, label: "Reading", icon: BookOpen, active: isActive(pathname, readingHref) },
    { href: "/timeline", label: "Today", icon: Orbit, active: realmForPath(pathname) === "timeline" },
    { href: "/connections", label: "People", icon: UsersRound, active: realmForPath(pathname) === "connection" },
  ];

  return (
    <>
    <nav
      className="fixed inset-x-0 top-0 z-50 px-3 pt-[max(.65rem,env(safe-area-inset-top))] sm:px-5"
      aria-label="Primary navigation"
    >
      <div className="mx-auto max-w-7xl rounded-[1.2rem] border border-white/[0.07] bg-[var(--sc-ink)]/80 shadow-[0_18px_70px_rgba(0,0,0,.32)] backdrop-blur-2xl backdrop-saturate-150">
        <div className="flex h-[62px] items-center justify-between px-3 sm:px-4">
          <Link
            href="/"
            className="group flex min-h-11 items-center gap-2.5 rounded-xl px-1.5 py-1 text-[var(--sc-ivory)] no-underline"
            data-testid="link-home"
            aria-label="Soul Codex home"
          >
            <span className="relative grid h-9 w-9 place-items-center rounded-full border border-[rgba(217,182,111,.28)] bg-[radial-gradient(circle_at_35%_30%,rgba(239,208,141,.15),rgba(154,116,220,.08)_45%,rgba(255,255,255,.02))] shadow-[0_0_28px_rgba(154,116,220,.12)]">
              <Eye className="h-[17px] w-[17px] text-[var(--sc-gold-bright)]" strokeWidth={1.7} />
              <span className="absolute -right-0.5 top-0 h-1.5 w-1.5 rounded-full bg-[var(--sc-teal)] shadow-[0_0_10px_var(--sc-teal)]" />
            </span>
            <span className="leading-none">
              <span className="block font-serif text-[1.04rem] font-semibold tracking-[-.015em] sm:text-[1.1rem]">Soul Codex</span>
              <span className="mt-1 hidden text-[9px] font-semibold uppercase tracking-[.19em] text-[var(--sc-stone)] sm:block">{realm.title}</span>
            </span>
          </Link>

          <div className="hidden items-center gap-1 xl:flex">
            <div className="mr-2 flex items-center rounded-xl border border-white/[0.055] bg-white/[0.022] p-1">
              {primaryLinks.map(({ href, label, icon: Icon }) => {
                const active = isActive(pathname, href);
                return (
                  <Link
                    key={label}
                    href={href}
                    data-testid={`link-${label.toLowerCase()}`}
                    aria-current={active ? "page" : undefined}
                    className={`flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-[12px] font-semibold no-underline transition-colors ${
                      active
                        ? "bg-white/[0.065] text-[var(--sc-ivory)] shadow-[inset_0_0_0_1px_rgba(217,182,111,.1)]"
                        : "text-[var(--sc-stone)] hover:bg-white/[0.035] hover:text-[var(--sc-ivory)]"
                    }`}
                  >
                    <Icon className={`h-3.5 w-3.5 ${active ? "text-[var(--sc-gold)]" : ""}`} strokeWidth={1.8} />
                    {label}
                  </Link>
                );
              })}
            </div>

            <Link
              href="/settings"
              className={`grid h-11 w-11 place-items-center rounded-lg border no-underline transition-colors ${
                isActive(pathname, "/settings")
                  ? "border-[rgba(217,182,111,.22)] bg-[rgba(217,182,111,.08)] text-[var(--sc-gold)]"
                  : "border-white/[0.06] text-[var(--sc-stone)] hover:bg-white/[0.04] hover:text-[var(--sc-ivory)]"
              }`}
              aria-label="Settings"
            >
              <Settings className="h-4 w-4" strokeWidth={1.8} />
            </Link>

            <Link href={profile ? readingHref : "/create"} className="ml-1 inline-flex items-center justify-center no-underline h-11 rounded-lg border border-[rgba(239,208,141,.28)] bg-[linear-gradient(135deg,#efd08d,#cda458)] px-3.5 text-[12px] font-bold text-[#170f07] shadow-[0_9px_24px_rgba(217,182,111,.13)] hover:brightness-105" data-testid="button-create-profile-nav">
                {profile ? <BookOpen className="mr-1.5 h-3.5 w-3.5" /> : <Sparkles className="mr-1.5 h-3.5 w-3.5" />}
                {profile ? "My Codex" : "Create profile"}
            </Link>
          </div>

          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="h-11 w-11 rounded-xl border border-white/[0.065] bg-white/[0.025] text-[var(--sc-ivory)] hover:bg-white/[0.06] xl:hidden" data-testid="button-menu" aria-label="Open navigation menu">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent className="overflow-y-auto overscroll-contain w-[min(88vw,360px)] border-l border-white/[0.07] bg-[var(--sc-ink)]/[.98] px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-[var(--sc-ivory)] backdrop-blur-2xl">
              <SheetTitle className="sr-only">Soul Codex navigation</SheetTitle><SheetDescription className="sr-only">Open an existing section of Soul Codex.</SheetDescription>
              <div className="mt-[max(2rem,env(safe-area-inset-top))]">
                <div className="mb-7 flex items-center gap-3 border-b border-white/[0.07] pb-5">
                  <span className="grid h-10 w-10 place-items-center rounded-full border border-[rgba(217,182,111,.25)] bg-[rgba(217,182,111,.06)] text-[var(--sc-gold-bright)]">
                    <Eye className="h-5 w-5" strokeWidth={1.7} />
                  </span>
                  <div>
                    <p className="m-0 font-serif text-lg font-semibold">Soul Codex</p>
                    <p className="mt-1 text-[10px] uppercase tracking-[.18em] text-[var(--sc-stone)]">{realm.title}</p>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  {primaryLinks.map(({ href, label, icon: Icon }) => {
                    const active = isActive(pathname, href);
                    return (
                      <Link
                        key={label}
                        href={href}
                        onClick={()=>setMenuOpen(false)}
                        data-testid={`link-${label.toLowerCase()}-mobile`}
                        aria-current={active ? "page" : undefined}
                        className={`flex min-h-12 items-center gap-3 rounded-xl border px-3.5 text-sm font-semibold no-underline ${
                          active
                            ? "border-[rgba(217,182,111,.2)] bg-[rgba(217,182,111,.07)] text-[var(--sc-ivory)]"
                            : "border-white/[0.055] bg-white/[0.018] text-[var(--sc-ivory-soft)]"
                        }`}
                      >
                        <Icon className={`h-4.5 w-4.5 ${active ? "text-[var(--sc-gold)]" : "text-[var(--sc-stone)]"}`} strokeWidth={1.8} />
                        {label}
                      </Link>
                    );
                  })}
                  <Link
                    href="/settings"
                    onClick={()=>setMenuOpen(false)}
                    aria-current={isActive(pathname, "/settings") ? "page" : undefined}
                    className="flex min-h-12 items-center gap-3 rounded-xl border border-white/[0.055] bg-white/[0.018] px-3.5 text-sm font-semibold text-[var(--sc-ivory-soft)] no-underline"
                  >
                    <Settings className="h-4.5 w-4.5 text-[var(--sc-stone)]" strokeWidth={1.8} />
                    Settings
                  </Link>
                </div>

                <Link href={profile ? readingHref : "/create"} onClick={()=>setMenuOpen(false)} className="mt-5 inline-flex items-center justify-center no-underline h-12 w-full rounded-xl border border-[rgba(239,208,141,.28)] bg-[linear-gradient(135deg,#efd08d,#cda458)] font-bold text-[#170f07]" data-testid="button-create-profile-mobile">
                    {profile ? <BookOpen className="mr-2 h-4 w-4" /> : <Sparkles className="mr-2 h-4 w-4" />}
                    {profile ? "Open My Codex" : "Create profile"}
                </Link>

                <p className="mt-7 text-center text-[10px] leading-relaxed text-[var(--sc-stone)]">
                  Evidence-aware identity insight.<br />Uncertainty stays visible.
                </p>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </nav>
    {showDock && (
      <nav className="sc-mobile-dock" aria-label="Quick navigation" data-testid="mobile-quick-navigation">
        {dockLinks.map(({ href, label, icon: Icon, active }) => (
          <Link key={label} href={href} aria-current={active ? "page" : undefined}
            data-testid={`dock-${label.toLowerCase()}`} className="sc-mobile-dock-link">
            <span className="sc-mobile-dock-icon"><Icon size={21} aria-hidden="true" /></span>
            <span>{label}</span>
          </Link>
        ))}
      </nav>
    )}
    </>
  );
}
