import { useEffect, useRef, useState } from "react";
import {
  Briefcase,
  Building2,
  Command as CommandIcon,
  ExternalLink,
  FileText,
  FlaskConical,
  FolderOpen,
  Home,
  Image as ImageIcon,
  Landmark,
  LayoutDashboard,
  Layers,
  LogOut,
  Mail,
  Menu,
  Newspaper,
  Search,
  Settings,
  ScrollText,
  Trash2,
  Truck,
  Users,
} from "lucide-react";
import { api, ApiError, type Me } from "./adminApi";
import { SCHEMAS, navSchemas } from "./adminSchemas";
import { publicSiteUrl } from "./adminUrls";
import { canLeaveEditor } from "./leaveGuard";
import ArchivedManager from "./ArchivedManager";
import ContentManager from "./ContentManager";
import Dashboard from "./Dashboard";
import LeadsManager from "./LeadsManager";
import MediaManager from "./MediaManager";
import SettingsManager from "./SettingsManager";
import AuditLog from "./AuditLog";
import AdminUsersManager from "./AdminUsersManager";
import { Button, Spinner, cn } from "./ui";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Toaster } from "@/components/ui/sonner";
import "./admin.css";
import "./base.css";
import "./base-overrides.css";

const ADMIN_HOST = "admin.bce-construction.com";

const typeIcons = {
  homepage: Home,
  about: Landmark,
  fleet: Truck,
  quality: FlaskConical,
  partners: Users,
  projects: FolderOpen,
  posts: Newspaper,
  vacancies: Briefcase,
  resources: FileText,
  businesses: Building2,
  offerings: Layers,
} as const;

const operationsNav = [
  { hash: "#/leads", label: "Leads", icon: Mail },
  { hash: "#/media", label: "Media", icon: ImageIcon },
  { hash: "#/archived", label: "Archived", icon: Trash2 },
  { hash: "#/settings", label: "Settings", icon: Settings },
  { hash: "#/audit", label: "Audit", icon: ScrollText },
  { hash: "#/users", label: "Admin Users", icon: Users },
];

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  not_allowed: "This Telegram account is not registered as an active admin.",
  invalid_phone: "Enter a valid Cambodian phone number registered by the super admin.",
  not_registered: "This phone number is not registered as an admin. Ask the super admin to add it in Admin Users.",
  phone_required: "Telegram did not share a verified phone number. Please allow phone number sharing to sign in.",
  phone_mismatch: "The Telegram account phone number does not match the phone number you entered.",
  telegram_mismatch: "This Telegram account is not linked to that phone number.",
  forbidden_role: "Your role does not allow this action.",
  cancelled: "Telegram sign-in was cancelled.",
  state_expired: "Sign-in session expired. Please try again.",
  ip_changed: "Your IP address changed. Please sign in with Telegram again.",
  not_configured: "Telegram OIDC is not configured on the server yet.",
};

export default function AdminApp() {
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<{ message: string; status?: number } | null>(null);
  const [hash, setHash] = useState(() => location.hash || "#/dashboard");
  const [commandOpen, setCommandOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const pendingHash = useRef<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const callbackErr = params.get("auth_error");
    if (callbackErr) {
      setAuthError({ message: AUTH_ERROR_MESSAGES[callbackErr] ?? "Telegram sign-in failed. Please try again." });
      params.delete("auth_error");
      const clean = params.toString();
      history.replaceState(null, "", `${location.pathname}${clean ? `?${clean}` : ""}${location.hash}`);
    }

    const onAdminHost =
      location.hostname === ADMIN_HOST ||
      location.hostname.startsWith("admin.") ||
      location.hostname === "localhost" ||
      location.hostname === "127.0.0.1";
    if (!onAdminHost) {
      setLoading(false);
      return;
    }
    api
      .me()
      .then((identity) => {
        setMe(identity);
        setAuthError(null);
      })
      .catch((err: unknown) => {
        if (err instanceof ApiError && err.status === 401 && err.code === "unauthenticated") return;
        setAuthError({
          message: err instanceof ApiError ? err.message : err instanceof Error ? err.message : "Could not reach the admin API",
          status: err instanceof ApiError ? err.status : undefined,
        });
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    let current = location.hash || "#/dashboard";
    const onHash = () => {
      const next = location.hash || "#/dashboard";
      if (next === current) return;
      // A navigation the admin started itself has already asked the guard.
      if (next === pendingHash.current) {
        pendingHash.current = null;
        current = next;
        setHash(next);
        return;
      }
      if (!canLeaveEditor()) {
        history.replaceState(null, "", current);
        return;
      }
      current = next;
      setHash(next);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen((open) => !open);
      }
      if (event.key === "Escape") setSidebarOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (loading) {
    return (
      <div className="bce-admin adm-login-main">
        <Spinner label="Checking Telegram session" />
      </div>
    );
  }

  if (!me) {
    return <LoginScreen error={authError} />;
  }

  const navigate = (next: string) => {
    const target = next.replace(/^#/, "");
    const current = location.hash.replace(/^#/, "") || "dashboard";
    setSidebarOpen(false);
    if (target === current) {
      setCommandOpen(false);
      return;
    }
    if (!canLeaveEditor()) return;
    pendingHash.current = `#${target}`;
    location.hash = target;
    setCommandOpen(false);
  };

  const route = hash.replace(/^#\/?/, "");
  const [section, param] = route.split("/");
  const contentSchema = section === "content" && param ? SCHEMAS[param] : undefined;
  const breadcrumb =
    contentSchema?.label ??
    (section === "leads"
      ? "Leads"
      : section === "media"
        ? "Media"
        : section === "archived"
          ? "Archived"
          : section === "settings"
            ? "Settings"
            : section === "audit"
              ? "Audit"
              : section === "users"
                ? "Admin Users"
                : "Dashboard");

  let page: React.ReactNode;
  if (contentSchema) {
    page = <ContentManager key={param} type={param} />;
  } else if (section === "leads") {
    page = <LeadsManager />;
  } else if (section === "media") {
    page = <MediaManager />;
  } else if (section === "archived") {
    page = <ArchivedManager />;
  } else if (section === "settings") {
    page = <SettingsManager />;
  } else if (section === "audit") {
    page = <AuditLog />;
  } else if (section === "users") {
    page = <AdminUsersManager />;
  } else {
    page = <Dashboard me={me} onNavigate={navigate} />;
  }

  const signOut = () => {
    void api.logout().finally(() => {
      setMe(null);
      setAuthError(null);
    });
  };

  const staging = () =>
    location.hostname.startsWith("admin.") ? "https://staging.bce-construction.com/" : "/";

  const navProps = { me, hash, section, param, navigate };

  return (
    <div className="bce-admin">
      <div className="adm-shell">
          <aside id="adm-sidebar" className={cn("adm-sidebar", sidebarOpen && "is-open")} aria-label="Admin navigation">
            <SidebarInner {...navProps} />
          </aside>
          {sidebarOpen && (
            <button type="button" className="adm-scrim" aria-label="Close navigation" onClick={() => setSidebarOpen(false)} />
          )}

          <div className="adm-body">
            <header className="adm-topbar">
              <div className="flex min-w-0 items-center gap-2">
                <button
                  type="button"
                  className="adm-menu-btn"
                  aria-label="Open navigation"
                  aria-controls="adm-sidebar"
                  aria-expanded={sidebarOpen}
                  onClick={() => setSidebarOpen(true)}
                >
                  <Menu className="size-5" />
                </button>
                <Breadcrumb className="hidden md:block">
                  <BreadcrumbList>
                    <BreadcrumbItem>
                      <BreadcrumbLink href="#/dashboard" onClick={(event) => { event.preventDefault(); navigate("#/dashboard"); }}>
                        BCE
                      </BreadcrumbLink>
                    </BreadcrumbItem>
                    <BreadcrumbSeparator />
                    <BreadcrumbItem>
                      <BreadcrumbLink href="#/dashboard" onClick={(event) => { event.preventDefault(); navigate("#/dashboard"); }}>
                        Operations
                      </BreadcrumbLink>
                    </BreadcrumbItem>
                    <BreadcrumbSeparator />
                    <BreadcrumbItem>
                      <BreadcrumbPage>{breadcrumb}</BreadcrumbPage>
                    </BreadcrumbItem>
                  </BreadcrumbList>
                </Breadcrumb>
                <span className="truncate text-sm font-medium md:hidden">{breadcrumb}</span>
              </div>

              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => setCommandOpen(true)} className="gap-2 text-muted-foreground">
                  <Search className="size-4" />
                  <span className="hidden sm:inline">Search</span>
                  <span className="ml-1 hidden rounded border px-1.5 py-0.5 font-mono text-[10px] sm:inline">⌘K</span>
                </Button>
                <Button variant="ghost" size="sm" className="adm-live-link" onClick={() => window.open(publicSiteUrl("/"), "_blank")}>
                  Live site <ExternalLink className="size-3.5" />
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      className="inline-flex size-9 items-center justify-center rounded-full transition-colors hover:bg-accent"
                      aria-label="Account menu"
                    >
                      <Avatar className="size-8">
                        {me.picture && <AvatarImage src={me.picture} alt={me.name || me.email} />}
                        <AvatarFallback className="bg-primary text-[10px] text-primary-foreground">
                          {(me.name || me.email || "AD").replace(/^@/, "").slice(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-60">
                    <DropdownMenuLabel>
                      <p className="truncate text-sm">{me.name || me.email}</p>
                      <p className="text-xs font-normal text-muted-foreground">
                        {me.username ? `@${me.username}` : me.email} · Telegram OIDC
                      </p>
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => window.open(publicSiteUrl("/"), "_blank")}>
                      <ExternalLink className="size-4" /> View live site
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => window.open(staging(), "_blank")}>
                      <ExternalLink className="size-4" /> View staging
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => navigate("#/settings")}>
                      <Settings className="size-4" /> Settings
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={signOut}>
                      <LogOut className="size-4" /> Sign out
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </header>

            <main className="adm-main">{page}</main>
          </div>
        </div>

        <CommandDialog open={commandOpen} onOpenChange={setCommandOpen}>
          <CommandInput placeholder="Search content and operations…" />
          <CommandList>
            <CommandEmpty>No results.</CommandEmpty>
            <CommandGroup heading="Content">
              {navSchemas.map((schema) => {
                const Icon = typeIcons[schema.type as keyof typeof typeIcons] ?? FileText;
                return (
                  <CommandItem key={schema.type} value={schema.label} onSelect={() => navigate(`#/content/${schema.type}`)}>
                    <Icon className="size-4" />
                    {schema.label}
                    <CommandShortcut>{schema.type}</CommandShortcut>
                  </CommandItem>
                );
              })}
            </CommandGroup>
            <CommandSeparator />
            <CommandGroup heading="Operations">
              {operationsNav.filter((item) => item.hash !== "#/users" || me.role === "owner").map((item) => (
                <CommandItem key={item.hash} value={item.label} onSelect={() => navigate(item.hash)}>
                  <item.icon className="size-4" />
                  {item.label}
                </CommandItem>
              ))}
            </CommandGroup>
            <CommandSeparator />
            <CommandGroup heading="Quick actions">
              <CommandItem value="Dashboard" onSelect={() => navigate("#/dashboard")}>
                <LayoutDashboard className="size-4" /> Dashboard
              </CommandItem>
              <CommandItem value="View live site" onSelect={() => window.open(publicSiteUrl("/"), "_blank")}>
                <ExternalLink className="size-4" /> View live site
              </CommandItem>
              <CommandItem value="View staging" onSelect={() => window.open(staging(), "_blank")}>
                <CommandIcon className="size-4" /> View staging
              </CommandItem>
            </CommandGroup>
          </CommandList>
        </CommandDialog>

        <Toaster position="bottom-right" richColors closeButton />
      </div>
  );
}

function SidebarInner({
  me,
  hash,
  section,
  param,
  navigate,
}: {
  me: Me;
  hash: string;
  section: string;
  param?: string;
  navigate: (next: string) => void;
}) {
  return (
    <>
      <div className="adm-sidebar-brand">
        <a href="#/dashboard" className="adm-wordmark" onClick={(event) => { event.preventDefault(); navigate("#/dashboard"); }}>
          BCE
          <small>Operations</small>
        </a>
        <span className="adm-brand-mark" aria-hidden>OPS</span>
      </div>

      <ScrollArea className="min-h-0 flex-1">
        <nav className="adm-nav">
          <p className="adm-nav-label">Overview</p>
          <NavLink href="#/dashboard" label="Dashboard" icon={LayoutDashboard} active={hash === "#/dashboard"} onClick={() => navigate("#/dashboard")} />

          <p className="adm-nav-label">Content</p>
          {navSchemas.map((schema) => {
            const Icon = typeIcons[schema.type as keyof typeof typeIcons] ?? FileText;
            return (
              <NavLink
                key={schema.type}
                href={`#/content/${schema.type}`}
                label={schema.label}
                icon={Icon}
                active={section === "content" && param === schema.type}
                onClick={() => navigate(`#/content/${schema.type}`)}
              />
            );
          })}

          <p className="adm-nav-label">Operations</p>
          {operationsNav.filter((item) => item.hash !== "#/users" || me.role === "owner").map((item) => (
            <NavLink key={item.hash} href={item.hash} label={item.label} icon={item.icon} active={hash === item.hash} onClick={() => navigate(item.hash)} />
          ))}
        </nav>
      </ScrollArea>

      <div className="adm-sidebar-foot">
        <div className="flex items-center gap-3">
          <Avatar className="size-8 border border-white/15">
            {me.picture && <AvatarImage src={me.picture} alt={me.name || me.email} />}
            <AvatarFallback className="bg-white/10 text-[10px] text-white">
              {(me.name || me.email || "AD").replace(/^@/, "").slice(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <p className="adm-user-email" title={me.name || me.email}>{me.name || me.email}</p>
            <p className="adm-user-role">{me.username ? `@${me.username}` : me.source === "dev" ? "Local Dev" : "Telegram OIDC"}</p>
          </div>
        </div>
      </div>
    </>
  );
}

function NavLink({
  href,
  label,
  icon: Icon,
  active,
  onClick,
}: {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <a
      href={href}
      onClick={(event) => { event.preventDefault(); onClick(); }}
      className={cn("adm-nav-link", active && "is-active")}
      aria-current={active ? "page" : undefined}
    >
      <span className="adm-nav-icon" aria-hidden><Icon className="size-4" /></span>
      {label}
    </a>
  );
}

const normalizeCambodiaPhoneInput = (raw: string): string | null => {
  let digits = raw.replace(/\D+/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("0")) digits = `855${digits.slice(1)}`;
  if (!/^855[1-9]\d{7,8}$/.test(digits)) return null;
  return digits;
};

function LoginScreen({ error }: { error: { message: string; status?: number } | null }) {
  const [phone, setPhone] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [loginError, setLoginError] = useState("");
  const [waiting, setWaiting] = useState(false);
  const popupRef = useRef<Window | null>(null);
  const pollRef = useRef<number | null>(null);
  const onAdminHost =
    location.hostname === ADMIN_HOST ||
    location.hostname.startsWith("admin.") ||
    location.hostname === "localhost" ||
    location.hostname === "127.0.0.1";
  const shownError = loginError || error?.message || "";

  useEffect(() => {
    const stopPolling = () => {
      if (pollRef.current !== null) {
        window.clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== location.origin) return;
      const data = event.data as { type?: string; error?: string } | null;
      if (!data || typeof data !== "object") return;
      if (data.type === "telegram-auth-success") {
        stopPolling();
        if (popupRef.current && !popupRef.current.closed) popupRef.current.close();
        window.location.reload();
      } else if (data.type === "telegram-auth-error") {
        stopPolling();
        if (popupRef.current && !popupRef.current.closed) popupRef.current.close();
        setWaiting(false);
        setLoginError(AUTH_ERROR_MESSAGES[data.error || ""] ?? "Telegram sign-in failed. Please try again.");
      }
    };
    window.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("message", onMessage);
      stopPolling();
    };
  }, []);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const normalized = normalizeCambodiaPhoneInput(phone);
    if (!normalized) {
      setPhoneError("Enter a valid Cambodian phone number (for example 070 733 994).");
      return;
    }
    setPhoneError("");
    setLoginError("");
    const redirect = location.hash || "/#/dashboard";
    const popupUrl = `/api/admin/auth/telegram/start?phone=${encodeURIComponent(normalized)}&popup=1&redirect_to=${encodeURIComponent(redirect)}`;
    const popup = window.open(
      popupUrl,
      "admin-telegram-login",
      "popup=yes,width=520,height=720,menubar=no,toolbar=no,location=yes,resizable=yes,scrollbars=yes",
    );
    if (!popup) {
      const fallbackUrl = `/api/admin/auth/telegram/start?phone=${encodeURIComponent(normalized)}&redirect_to=${encodeURIComponent(redirect)}`;
      window.location.href = fallbackUrl;
      return;
    }
    popupRef.current = popup;
    setWaiting(true);
    if (pollRef.current !== null) window.clearInterval(pollRef.current);
    pollRef.current = window.setInterval(() => {
      if (!popupRef.current || popupRef.current.closed) {
        if (pollRef.current !== null) {
          window.clearInterval(pollRef.current);
          pollRef.current = null;
        }
        popupRef.current = null;
        setWaiting(false);
      }
    }, 600);
  };

  return (
    <div className="bce-admin flex min-h-screen w-full items-center justify-center bg-[#3a1a07] p-4 sm:p-6 lg:p-8">
      <div className="w-full max-w-[1120px] rounded-[28px] bg-white p-4 shadow-[0_32px_90px_rgba(0,0,0,0.4)] sm:p-5 lg:p-6">
        <div className="grid lg:grid-cols-[0.86fr_1.14fr]">
          <div className="relative hidden min-h-[540px] overflow-hidden rounded-[18px] bg-[#0a0a0a] p-9 text-white lg:flex lg:flex-col">
            <div className="pointer-events-none absolute inset-0 opacity-60 [background-image:repeating-linear-gradient(90deg,rgba(255,255,255,0.025)_0px,rgba(255,255,255,0.025)_1px,transparent_1px,transparent_7px)]" />
            <div className="pointer-events-none absolute -bottom-24 -left-20 h-[75%] w-[90%] overflow-hidden blur-[2px]">
              <div className="absolute bottom-0 left-[6%] h-[68%] w-[30%] rounded-t-[999px] bg-[linear-gradient(to_top,#ffe3c4_0%,#ff9a3d_28%,#f97316_55%,rgba(194,65,12,0.35)_82%,transparent_100%)] opacity-90 blur-[28px]" />
              <div className="absolute bottom-0 left-[36%] h-[48%] w-[18%] rounded-t-[999px] bg-[linear-gradient(to_top,#ffd0a3_0%,#fb923c_40%,#ea580c_75%,transparent_100%)] opacity-85 blur-[20px]" />
              <div className="absolute bottom-0 left-[53%] h-[60%] w-[20%] rounded-t-[999px] bg-[linear-gradient(to_top,#ffe0bf_0%,#f97316_45%,#c2410c_80%,transparent_100%)] opacity-80 blur-[24px]" />
              <div className="absolute bottom-0 left-[74%] h-[35%] w-[18%] rounded-t-[999px] bg-[linear-gradient(to_top,#ffbf7a_0%,#ea580c_60%,transparent_100%)] opacity-60 blur-[22px]" />
              <div className="absolute -bottom-16 left-[5%] h-[40%] w-[80%] rounded-full bg-orange-500/35 blur-[60px]" />
            </div>
            <h2 className="relative z-10 max-w-[310px] text-[40px] font-medium leading-[1.16] tracking-[-0.035em] text-white">
              Build the site<br />from one<br />quiet place.
            </h2>
          </div>

          <div className="flex min-h-[540px] items-center px-6 py-10 sm:px-10 lg:px-0">
            <div className="mx-auto w-full max-w-[380px] lg:mx-0 lg:ml-14 lg:mr-8">
              <img src="/favicon.svg" alt="BCE" className="h-12 w-12 rounded-[12px]" />
              <h1 className="mt-7 text-[38px] font-semibold leading-[1.05] tracking-[-0.04em] text-[#111]">Get Started</h1>
              <p className="mt-3 text-[15px] leading-6 text-neutral-400">Welcome to BCE Operations — Let's get started</p>
              <div className="my-7 h-px w-full bg-black/10" />
              {onAdminHost ? (
                <form onSubmit={submit} className="flex flex-col">
                  {shownError && <div className="mb-4"><AdmError message={shownError} /></div>}
                  <label htmlFor="admin-phone" className="text-sm font-medium text-neutral-400">
                    Cambodian phone number
                  </label>
                  <input
                    id="admin-phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="070 733 994"
                    value={phone}
                    onChange={(event) => {
                      setPhone(event.target.value);
                      if (phoneError) setPhoneError("");
                      if (loginError) setLoginError("");
                    }}
                    className="mt-2 h-[52px] w-full rounded-[10px] border border-neutral-200 bg-white px-4 text-[15px] text-neutral-900 outline-none transition placeholder:text-neutral-300 focus:border-[#f97316] focus:ring-4 focus:ring-orange-500/10"
                  />
                  {phoneError && <p className="mt-2 text-xs leading-5 text-red-600">{phoneError}</p>}
                  <button
                    type="submit"
                    className="mt-8 h-[52px] w-full rounded-[10px] bg-[#f97316] text-[16px] font-medium text-white transition hover:bg-[#ea580c] disabled:cursor-wait disabled:opacity-70"
                    disabled={waiting}
                  >
                    {waiting ? "Waiting for Telegram…" : "Continue with Telegram"}
                  </button>
                </form>
              ) : (
                <>
                  <p className="text-[15px] leading-6 text-neutral-400">Open the admin console to sign in.</p>
                  <a
                    href={`https://${ADMIN_HOST}/`}
                    className="mt-8 flex h-[52px] w-full items-center justify-center rounded-[10px] bg-[#f97316] text-[16px] font-medium text-white transition hover:bg-[#ea580c]"
                  >
                    Open {ADMIN_HOST}
                  </a>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function AdmError({ message }: { message: string }) {
  return <div className="rounded-[12px] bg-[var(--base-red-50)] px-4 py-3 text-sm leading-5 text-[var(--base-red-700)]">{message}</div>;
}
