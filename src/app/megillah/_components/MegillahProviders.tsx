"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  createUserWithEmailAndPassword,
  getRedirectResult,
  GoogleAuthProvider,
  isSignInWithEmailLink,
  onAuthStateChanged,
  sendSignInLinkToEmail,
  signInWithEmailAndPassword,
  signInWithEmailLink,
  signInWithPopup,
  signInWithRedirect,
  type User,
} from "firebase/auth";
import { auth } from "firebaseConfig";
import { Button } from "~/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "~/components/ui/dialog";
import { Input } from "~/components/ui/input";

type Session = {
  username: string | null;
  isAdmin: boolean;
  blocked: boolean;
};

type MegillahContextValue = {
  user: User | null;
  session: Session | null;
  loading: boolean;
  openAuth: () => void;
  runWithAccount: (action: () => void) => void;
  toggleLike: (issue: number) => Promise<boolean>;
  likedIssues: Set<number>;
  authFetch: (url: string, init?: RequestInit) => Promise<Response>;
};

const MegillahContext = createContext<MegillahContextValue | null>(null);

export function useMegillah() {
  const value = useContext(MegillahContext);
  if (!value) throw new Error("useMegillah must be used inside the Megillah pages.");
  return value;
}

async function authorized(user: User, url: string, init?: RequestInit) {
  const headers = new Headers(init?.headers);
  headers.set("Authorization", `Bearer ${await user.getIdToken()}`);
  if (init?.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  return fetch(url, { ...init, headers });
}

function authMessage(error: unknown) {
  const code = typeof error === "object" && error && "code" in error ? String(error.code) : "";
  if (code === "auth/unauthorized-domain") {
    return "This site isn’t an authorized domain yet. Add it in Firebase Authentication → Settings → Authorized domains.";
  }
  if (code === "auth/operation-not-allowed") {
    return "That sign-in method isn’t enabled yet. Turn it on in Firebase Authentication → Sign-in method.";
  }
  if (code === "auth/email-already-in-use") return "That email already has an account. Sign in instead.";
  if (code === "auth/weak-password") return "Use a password of at least 6 characters.";
  if (code === "auth/invalid-email") return "That email doesn’t look right.";
  if (code === "auth/too-many-requests") return "Too many attempts. Wait a moment and try again.";
  if (
    code === "auth/invalid-credential" ||
    code === "auth/wrong-password" ||
    code === "auth/user-not-found"
  ) {
    return "That email and password did not match.";
  }
  if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") return "";
  return "Sign-in didn’t complete. Please try again.";
}

export default function MegillahProviders({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [authOpen, setAuthOpen] = useState(false);
  const [usernameOpen, setUsernameOpen] = useState(false);
  const [likedIssues, setLikedIssues] = useState<Set<number>>(new Set());
  const pending = useRef<(() => void) | null>(null);

  const refreshSession = useCallback(async (nextUser: User | null) => {
    if (!nextUser) {
      setSession(null);
      setLikedIssues(new Set());
      return;
    }
    const response = await authorized(nextUser, "/api/megillah/session");
    if (!response.ok) {
      setSession({ username: null, isAdmin: false, blocked: false });
      return;
    }
    const body = (await response.json()) as Session;
    setSession(body);
    if (!body.username) setUsernameOpen(true);
    const likes = await authorized(nextUser, "/api/megillah/likes");
    if (likes.ok) {
      const data = (await likes.json()) as { issues?: number[] };
      setLikedIssues(new Set(data.issues ?? []));
    }
  }, []);

  useEffect(() => {
    void getRedirectResult(auth).catch(() => undefined);
    return onAuthStateChanged(auth, (next) => {
      setUser(next);
      setLoading(false);
      void refreshSession(next);
    });
  }, [refreshSession]);

  useEffect(() => {
    if (!user || !session?.username || !pending.current) return;
    const action = pending.current;
    pending.current = null;
    action();
  }, [user, session]);

  const openAuth = useCallback(() => {
    try {
      sessionStorage.setItem("megillahReturnTo", window.location.pathname + window.location.search);
    } catch {
      // Ignore private-mode storage failures.
    }
    setAuthOpen(true);
  }, []);

  const runWithAccount = useCallback(
    (action: () => void) => {
      if (!user) {
        pending.current = action;
        openAuth();
        return;
      }
      if (!session?.username) {
        pending.current = action;
        setUsernameOpen(true);
        return;
      }
      if (session.blocked) return;
      action();
    },
    [openAuth, session, user],
  );

  const toggleLike = useCallback(
    async (issue: number) => {
      if (!user) return false;
      const response = await authorized(user, "/api/megillah/likes", {
        method: "POST",
        body: JSON.stringify({ issue }),
      });
      const body = (await response.json()) as { liked?: boolean; error?: string };
      if (!response.ok) throw new Error(body.error ?? "Could not update the like.");
      setLikedIssues((current) => {
        const next = new Set(current);
        if (body.liked) next.add(issue);
        else next.delete(issue);
        return next;
      });
      return Boolean(body.liked);
    },
    [user],
  );

  const authFetch = useCallback(
    async (url: string, init?: RequestInit) => {
      if (!user) throw new Error("Sign in to continue.");
      return authorized(user, url, init);
    },
    [user],
  );

  return (
    <MegillahContext.Provider
      value={{ user, session, loading, openAuth, runWithAccount, toggleLike, likedIssues, authFetch }}
    >
      {children}
      <AuthDialog
        open={authOpen}
        onOpenChange={setAuthOpen}
        onSignedIn={() => setAuthOpen(false)}
      />
      <UsernameDialog
        open={usernameOpen && Boolean(user) && !session?.username}
        onOpenChange={setUsernameOpen}
        onSaved={(username) => {
          setSession((current) => ({
            username,
            isAdmin: current?.isAdmin ?? false,
            blocked: current?.blocked ?? false,
          }));
          setUsernameOpen(false);
        }}
        save={async (username) => {
          if (!user) return "Sign in first.";
          const response = await authorized(user, "/api/megillah/profile", {
            method: "POST",
            body: JSON.stringify({ username }),
          });
          const body = (await response.json()) as { username?: string; error?: string };
          if (!response.ok) return body.error ?? "Could not save that username.";
          return null;
        }}
      />
    </MegillahContext.Provider>
  );
}

function AuthDialog({
  open,
  onOpenChange,
  onSignedIn,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSignedIn: () => void;
}) {
  const [mode, setMode] = useState<"password" | "create" | "link">("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function google() {
    setMessage(null);
    setBusy(true);
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
      onSignedIn();
    } catch (error) {
      const code = typeof error === "object" && error && "code" in error ? String(error.code) : "";
      if (code === "auth/popup-blocked") {
        await signInWithRedirect(auth, provider);
        return;
      }
      const text = authMessage(error);
      if (text) setMessage(text);
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setMessage(null);
    setBusy(true);
    try {
      if (mode === "link") {
        window.localStorage.setItem("megillahEmailForSignIn", email.trim());
        await sendSignInLinkToEmail(auth, email.trim(), {
          url: `${window.location.origin}/megillah/finish-signin`,
          handleCodeInApp: true,
        });
        setMessage("Check your email for a sign-in link.");
        return;
      }
      if (mode === "create") {
        await createUserWithEmailAndPassword(auth, email.trim(), password);
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      }
      onSignedIn();
    } catch (error) {
      const text = authMessage(error);
      if (text) setMessage(text);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="font-sans">
        <DialogHeader>
          <DialogTitle className="font-serif text-2xl font-normal">Sign in to Megillah</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          Reading is open to everyone. Sign in to comment, like an issue, and pick a public username.
        </p>
        <Button type="button" variant="outline" className="h-11 w-full" onClick={() => void google()} disabled={busy}>
          Continue with Google
        </Button>
        <div className="flex gap-2 text-xs">
          {(
            [
              ["password", "Password"],
              ["create", "Create account"],
              ["link", "Email link"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`eyebrow rounded-full px-3 py-2 ${mode === id ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
              onClick={() => setMode(id)}
            >
              {label}
            </button>
          ))}
        </div>
        <form onSubmit={(event) => void submit(event)} className="grid gap-3">
          <Input
            type="email"
            required
            autoComplete="email"
            placeholder="Email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="h-11"
          />
          {mode !== "link" && (
            <Input
              type="password"
              required
              autoComplete={mode === "create" ? "new-password" : "current-password"}
              placeholder="Password"
              minLength={6}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="h-11"
            />
          )}
          {message && (
            <p role="alert" className="text-sm text-muted-foreground">
              {message}
            </p>
          )}
          <Button type="submit" className="h-11" disabled={busy}>
            {busy ? "Working…" : mode === "link" ? "Email me a link" : mode === "create" ? "Create account" : "Sign in"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function UsernameDialog({
  open,
  onOpenChange,
  onSaved,
  save,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (username: string) => void;
  save: (username: string) => Promise<string | null>;
}) {
  const [username, setUsername] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const message = await save(username.trim());
    setBusy(false);
    if (message) {
      setError(message);
      return;
    }
    onSaved(username.trim());
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="font-sans">
        <DialogHeader>
          <DialogTitle className="font-serif text-2xl font-normal">Choose a username</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          This is the name shown on your comments. 3–20 letters, numbers, or underscores. It stays unique.
        </p>
        <form onSubmit={(event) => void submit(event)} className="grid gap-3">
          <Input
            required
            minLength={3}
            maxLength={20}
            pattern="[A-Za-z0-9_]{3,20}"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            placeholder="username"
            className="h-11"
          />
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <Button type="submit" className="h-11" disabled={busy}>
            {busy ? "Saving…" : "Save username"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function FinishSignIn() {
  const [message, setMessage] = useState("Signing you in…");

  useEffect(() => {
    const href = window.location.href;
    if (!isSignInWithEmailLink(auth, href)) {
      setMessage("This sign-in link is missing or already used.");
      return;
    }
    const stored = window.localStorage.getItem("megillahEmailForSignIn");
    const email = stored ?? window.prompt("Confirm the email address you used") ?? "";
    if (!email) {
      setMessage("Enter the email address to finish signing in.");
      return;
    }
    void signInWithEmailLink(auth, email.trim(), href)
      .then(() => {
        window.localStorage.removeItem("megillahEmailForSignIn");
        const back = sessionStorage.getItem("megillahReturnTo") ?? "/megillah";
        window.location.replace(back);
      })
      .catch(() => setMessage("That sign-in link could not be used. Request a new one."));
  }, []);

  return <p className="py-24 text-center text-muted-foreground">{message}</p>;
}
