"use client";
import { Component, useEffect, useState, useSyncExternalStore, type ErrorInfo, type ReactNode } from "react";
import { bootSession, currentLang, currentTheme, logout, setPublicLang, setPublicTheme, t, useApp, type Lang } from "./lib/core";
import { loadFullQuran } from "./data/quran";
import { registerServiceWorker } from "./lib/pwa";
import { NetPill, SplashOverlay, UpdateBanner } from "./components/pwa";
import { AvatarBadge, Icon, Toasts } from "./components/ui";
import { AboutPage, Footer, PublicNav } from "./pages/landing";
import { PremiumLandingPage } from "./pages/premium-landing";
import { LoginPage, RegisterPage, ResetPage } from "./pages/auth";
import { ReaderPage, SurahIndexPage } from "./pages/quran";
import { MemorizePage, PracticePage, ReviewPage } from "./pages/practice";
import { BookmarksPage, NotesPage, ProfilePage, ProgressPage, SettingsPage } from "./pages/learn";
import { PremiumDashboard } from "./pages/dashboard";
import { TajweedIndexPage, TajweedLessonPage } from "./pages/tajweed";

/* ---------------- tiny hash router ---------------- */

function subscribeHash(cb: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
}

const getHashSnapshot = () => (typeof window !== "undefined" ? location.hash.replace(/^#\/?/, "") : "");
const getServerHashSnapshot = () => "";

function useHash(): string[] {
  const hash = useSyncExternalStore(subscribeHash, getHashSnapshot, getServerHashSnapshot);
  return hash.split("/").filter(Boolean);
}

/* ---------------- app shell ---------------- */

const NAV: [string, string, string][] = [
  ["#/app", "nav.dashboard", "home"],
  ["#/app/quran", "nav.quran", "book"],
  ["#/app/practice", "nav.practice", "mic"],
  ["#/app/memorize", "nav.memorize", "brain"],
  ["#/app/review", "nav.review", "refresh"],
  ["#/app/tajweed", "nav.tajweed", "sparkle"],
  ["#/app/progress", "nav.progress", "chart"],
  ["#/app/bookmarks", "nav.bookmarks", "bookmark"],
  ["#/app/notes", "nav.notes", "note"],
];

function Sidebar({ path }: { path: string }) {
  const { user, data } = useApp();
  const [online, setOnline] = useState(() => (typeof navigator !== "undefined" ? navigator.onLine : true));
  const lang = currentLang();
  const activeTheme = data?.settings.theme ?? currentTheme();
  const isDark = activeTheme === "dark";
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);
  const isActive = (href: string) => {
    const h = href.replace(/^#\//, "");
    if (h === "app") return path === "app";
    return path === h || path.startsWith(h + "/");
  };
  return (
    <aside className="hidden lg:flex flex-col w-[248px] shrink-0 bg-forest text-cream sticky top-0 h-screen border-r-2 border-ink">
      <a href="#/app" className="flex items-center gap-3 px-6 py-6 group">
        <span className="w-10 h-10 rounded-xl bg-sun border-2 border-ink grid place-items-center group-hover:rotate-6 transition-transform">
          <Icon name="moon" className="w-5 h-5 text-ink" />
        </span>
        <span className="font-display text-xl tracking-wide">NOOR</span>
      </a>
      <nav className="flex-1 px-3 space-y-1 overflow-y-auto scrollbar-thin">
        {NAV.map(([href, key, icon]) => (
          <a
            key={href}
            href={href}
            className={`flex items-center gap-3 px-4 py-2.5 rounded-xl font-semibold text-sm transition-all ${
              isActive(href) ? "bg-sun text-ink border-2 border-ink shadow-hard-sm -translate-y-px" : "text-cream/75 hover:bg-forest-soft hover:text-cream border-2 border-transparent"
            }`}
          >
            <Icon name={icon} className="w-4.5 h-4.5" />
            {t(key)}
          </a>
        ))}
        <div className="pt-4 mt-4 border-t border-cream/15 space-y-1">
          {[
            ["#/app/profile", "nav.profile", "user"],
            ["#/app/settings", "nav.settings", "gear"],
          ].map(([href, key, icon]) => (
            <a
              key={href}
              href={href}
              className={`flex items-center gap-3 px-4 py-2.5 rounded-xl font-semibold text-sm transition-all ${
                isActive(href) ? "bg-sun text-ink border-2 border-ink" : "text-cream/75 hover:bg-forest-soft hover:text-cream border-2 border-transparent"
              }`}
            >
              <Icon name={icon} className="w-4.5 h-4.5" />
              {t(key)}
            </a>
          ))}
        </div>
      </nav>
      <div className="p-4 border-t border-cream/15 space-y-2.5">
        {/* Quick language + theme bar */}
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="flex border border-cream/25 rounded-lg overflow-hidden text-[11px] font-bold">
            {(["en", "rw"] as Lang[]).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setPublicLang(l)}
                className={`px-2.5 py-1 uppercase cursor-pointer transition-colors ${
                  lang === l ? "bg-sun text-ink" : "text-cream/75 hover:bg-forest-soft"
                }`}
              >
                {l.toUpperCase()}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setPublicTheme(isDark ? "light" : "dark")}
            className="inline-flex items-center gap-1.5 border border-cream/25 rounded-lg px-2.5 py-1 text-[11px] font-bold uppercase text-cream/85 hover:bg-forest-soft cursor-pointer transition-colors"
            aria-label={isDark ? t("settings.light") : t("settings.dark")}
            title={isDark ? t("settings.light") : t("settings.dark")}
          >
            <Icon name={isDark ? "sun" : "moon"} className="w-3.5 h-3.5 text-sun" />
            {isDark ? t("settings.light") : t("settings.dark")}
          </button>
        </div>

        {user && (
          <div className="flex items-center gap-3 px-2 py-1.5">
            <AvatarBadge color={user.avatar.color} glyph={user.avatar.glyph} size="w-10 h-10 text-base" />
            <div className="flex-1 min-w-0">
              <p className="font-bold text-sm truncate">{user.name}</p>
              <p className="text-[11px] text-cream/50 truncate">{user.email}</p>
            </div>
            <button onClick={async () => { await logout(); location.hash = "#/"; }} className="p-2 rounded-lg text-cream/60 hover:text-cream hover:bg-forest-soft transition-colors cursor-pointer" aria-label={t("action.logout")}>
              <Icon name="logout" className="w-4.5 h-4.5" />
            </button>
          </div>
        )}
        <p className={`flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest px-2 ${online ? "text-cream/50" : "text-sun"}`}>
          <span className={`w-2 h-2 rounded-full ${online ? "bg-sage" : "bg-sun animate-pulse"}`} />
          {online ? t("nav.synced") : t("nav.offline")}
        </p>
      </div>
    </aside>
  );
}

function MobileNav({ path }: { path: string }) {
  const items: [string, string, string][] = [
    ["#/app", "nav.home", "home"],
    ["#/app/quran", "nav.quran", "book"],
    ["#/app/practice", "nav.practice", "mic"],
    ["#/app/review", "nav.review", "refresh"],
    ["#/app/progress", "nav.progress", "chart"],
  ];
  const isActive = (href: string) => {
    const h = href.replace(/^#\//, "");
    if (h === "app") return path === "app";
    return path === h || path.startsWith(h + "/");
  };
  return (
    <nav className="lg:hidden fixed bottom-0 inset-x-0 z-50 bg-forest border-t-2 border-ink flex">
      {items.map(([href, key, icon]) => (
        <a key={href} href={href} className={`flex-1 flex flex-col items-center gap-1 py-3 text-[10px] font-bold uppercase tracking-wider transition-colors ${isActive(href) ? "text-sun" : "text-cream/60"}`}>
          <span className={`w-9 h-9 grid place-items-center rounded-xl border-2 transition-all ${isActive(href) ? "border-sun bg-forest-soft -translate-y-1" : "border-transparent"}`}>
            <Icon name={icon} className="w-5 h-5" />
          </span>
          {t(key)}
        </a>
      ))}
    </nav>
  );
}

function TopBar() {
  const { user, data } = useApp();
  const lang = currentLang();
  const activeTheme = data?.settings.theme ?? currentTheme();
  const isDark = activeTheme === "dark";
  return (
    <header className="lg:hidden sticky top-0 z-40 bg-forest text-cream border-b-2 border-ink flex items-center justify-between px-4 py-3">
      <a href="#/app" className="flex items-center gap-2.5">
        <span className="w-9 h-9 rounded-xl bg-sun border-2 border-ink grid place-items-center">
          <Icon name="moon" className="w-4.5 h-4.5 text-ink" />
        </span>
        <span className="font-display text-lg tracking-wide">NOOR</span>
      </a>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setPublicLang(lang === "rw" ? "en" : "rw")}
          className="border border-cream/30 rounded-lg px-2 py-1 text-[11px] font-bold uppercase text-cream hover:bg-forest-soft cursor-pointer"
          aria-label={t("settings.language")}
        >
          {lang.toUpperCase()}
        </button>
        <button
          type="button"
          onClick={() => setPublicTheme(isDark ? "light" : "dark")}
          className="border border-cream/30 rounded-lg p-1.5 text-sun hover:bg-forest-soft cursor-pointer"
          aria-label={isDark ? t("settings.light") : t("settings.dark")}
        >
          <Icon name={isDark ? "sun" : "moon"} className="w-4 h-4" />
        </button>
        <NetPill className="hidden sm:inline-flex" />
        <a href="#/app/profile" aria-label={t("nav.profile")}>
          {user && <AvatarBadge color={user.avatar.color} glyph={user.avatar.glyph} size="w-9 h-9 text-sm" />}
        </a>
        <button onClick={async () => { await logout(); location.hash = "#/"; }} className="text-cream/70 hover:text-cream p-1 cursor-pointer" aria-label={t("action.logout")}>
          <Icon name="logout" className="w-5 h-5" />
        </button>
      </div>
    </header>
  );
}

function AppShell({ children, path }: { children: ReactNode; path: string }) {
  return (
    <div className="min-h-screen bg-cream dark:bg-night dark:text-cream flex grain">
      <Sidebar path={path} />
      <div className="flex-1 min-w-0 relative z-10">
        <TopBar />
        <main className="pb-28 lg:pb-16">{children}</main>
      </div>
      <MobileNav path={path} />
    </div>
  );
}

function PublicShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-cream dark:bg-night dark:text-cream grain">
      <PublicNav />
      <div className="relative z-10">{children}</div>
      <Footer />
    </div>
  );
}

/* ---------------- error boundary ---------------- */

class AppErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || "An unexpected error occurred." };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("AppErrorBoundary caught error:", error, info);
  }

  render() {
    if (this.state.hasError) {
      let displayMsg = this.state.message;
      try {
        const parsed = JSON.parse(displayMsg) as { error?: string; operationType?: string; path?: string };
        if (parsed?.error) {
          displayMsg = `Cloud sync ${parsed.operationType || "operation"} issue (${parsed.path || "data"}): ${parsed.error}`;
        }
      } catch {
        /* plain message */
      }
      return (
        <div className="min-h-screen bg-cream grain grid place-items-center p-6">
          <div className="max-w-md w-full bg-paper border-2 border-ink shadow-hard rounded-[2rem] p-8 text-center">
            <span className="inline-grid place-items-center w-14 h-14 rounded-2xl bg-blush border-2 border-ink mb-4">
              <Icon name="shield" className="w-7 h-7 text-burg" />
            </span>
            <h1 className="font-display text-3xl uppercase">Something went wrong</h1>
            <p className="text-sm text-ink/70 mt-3 break-words">{displayMsg}</p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: "" });
                window.location.reload();
              }}
              className="mt-6 inline-flex items-center gap-2 bg-ink text-cream border-2 border-ink rounded-full px-6 py-3 font-bold uppercase text-xs tracking-wider cursor-pointer"
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

/* ---------------- root ---------------- */

function AppInner() {
  const parts = useHash();
  const { user, data, ready } = useApp();
  const path = parts.join("/") || "home";
  const themePref = data?.settings.theme ?? currentTheme();
  const langPref = currentLang();

  // restore authenticated session cookie on boot
  useEffect(() => {
    void bootSession();
  }, []);

  // pre-sync the complete validated dataset (cached on-device for offline use)
  useEffect(() => {
    loadFullQuran().catch(() => {});
  }, []);

  // PWA: register the service worker once
  useEffect(() => {
    registerServiceWorker();
  }, []);

  // theme + language side effects (including live OS dark mode listener when theme === "system")
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const applyTheme = () => {
      const dark = themePref === "dark" || (themePref === "system" && mq.matches);
      document.documentElement.classList.toggle("dark", dark);
    };
    applyTheme();
    if (themePref === "system") {
      mq.addEventListener("change", applyTheme);
      return () => mq.removeEventListener("change", applyTheme);
    }
  }, [themePref]);

  useEffect(() => {
    document.documentElement.dir = langPref === "ar" ? "rtl" : "ltr";
    document.documentElement.lang = langPref;
  }, [langPref]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [path]);

  // guards (wait until backend session boot completes)
  const needsAuth = parts[0] === "app";
  const isAuthPage = ["login", "register", "reset"].includes(parts[0] ?? "");
  useEffect(() => {
    if (!ready) return;
    if (needsAuth && !user) location.hash = "#/login";
    if (isAuthPage && user) location.hash = "#/app";
  }, [ready, needsAuth, isAuthPage, user]);

  let page: ReactNode;

  if (needsAuth && (!ready || !user)) {
    page = !ready ? (
      <div className="min-h-screen bg-cream grain grid place-items-center">
        <div className="text-center">
          <span className="inline-grid place-items-center w-16 h-16 rounded-2xl bg-sun border-2 border-ink shadow-hard animate-pulse">
            <Icon name="moon" className="w-8 h-8 text-ink" />
          </span>
          <p className="font-display text-xl uppercase tracking-wider mt-4 text-ink/70">Loading session…</p>
        </div>
      </div>
    ) : null;
  } else {
    const [p0, p1, p2, p3] = parts;
    switch (p0 ?? "") {
      case "":
        page = <PremiumLandingPage />;
        break;
      case "about":
        page = <AboutPage />;
        break;
      case "login":
        page = <LoginPage />;
        break;
      case "register":
        page = <RegisterPage />;
        break;
      case "reset":
        page = <ResetPage />;
        break;
      case "quran":
        page = p1 ? (
          <PublicShell><ReaderPage s={Number(p1)} a={p2 ? Number(p2) : undefined} /></PublicShell>
        ) : (
          <PublicShell><SurahIndexPage /></PublicShell>
        );
        break;
      case "tajweed":
        page = p1 ? (
          <PublicShell><TajweedLessonPage id={p1} /></PublicShell>
        ) : (
          <PublicShell><TajweedIndexPage /></PublicShell>
        );
        break;
      case "app": {
        if (!user) break;
        let inner: ReactNode;
        switch (p1 ?? "") {
          case "":
            inner = <PremiumDashboard />;
            break;
          case "quran":
            inner = p2 ? <ReaderPage s={Number(p2)} a={p3 ? Number(p3) : undefined} inApp /> : <SurahIndexPage inApp />;
            break;
          case "practice": {
            const pmode = parts[4];
            inner = <PracticePage s={p2 ? Number(p2) : undefined} a={p3 ? Number(p3) : undefined} mode={pmode === "review" ? "review" : pmode === "memorize" ? "memorize" : "practice"} />;
            break;
          }
          case "memorize":
            inner = <MemorizePage s={p2 ? Number(p2) : undefined} a={p3 ? Number(p3) : undefined} />;
            break;
          case "review":
            inner = <ReviewPage />;
            break;
          case "tajweed":
            inner = p2 ? <TajweedLessonPage id={p2} inApp /> : <TajweedIndexPage inApp />;
            break;
          case "progress":
            inner = <ProgressPage />;
            break;
          case "bookmarks":
            inner = <BookmarksPage />;
            break;
          case "notes":
            inner = <NotesPage />;
            break;
          case "profile":
            inner = <ProfilePage />;
            break;
          case "settings":
            inner = <SettingsPage />;
            break;
          default:
            inner = <PremiumDashboard />;
        }
        page = <AppShell path={path}>{inner}</AppShell>;
        break;
      }
      default:
        page = <PremiumLandingPage />;
    }
  }

  return (
    <>
      <SplashOverlay />
      {page}
      <UpdateBanner />
      <Toasts />
    </>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <AppInner />
    </AppErrorBoundary>
  );
}
