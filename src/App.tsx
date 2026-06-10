import React, { useState, useEffect } from "react";
import { 
  motion, 
  AnimatePresence 
} from "motion/react";
import { 
  Shield, 
  Users, 
  User as UserIcon, 
  Lock, 
  Mail, 
  Key, 
  LogOut, 
  MapPin, 
  Globe, 
  Clock, 
  CheckCircle, 
  XCircle, 
  Trash2, 
  UserMinus, 
  UserPlus, 
  PlusCircle, 
  Fingerprint, 
  Code,
  Edit3,
  Loader2,
  RefreshCw,
  AlertTriangle
} from "lucide-react";
import { User, AuthState, UserRole } from "./types";

interface Toast {
  id: string;
  type: "success" | "error" | "info";
  message: string;
}

export default function App() {
  // --- STATE DEFINITIONS ---
  const [authState, setAuthState] = useState<AuthState>(() => {
    const savedToken = localStorage.getItem("jwt_token");
    const savedUser = localStorage.getItem("jwt_user");
    return {
      token: savedToken,
      user: savedUser ? JSON.parse(savedUser) : null,
      loading: true,
    };
  });

  const [activeView, setActiveView] = useState<"login" | "signup" | "dashboard">("login");
  const [activeTab, setActiveTab] = useState<"profile" | "admin" | "jwt">("profile");
  
  // Login fields
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  // Signup fields
  const [signupUsername, setSignupUsername] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [signupRole, setSignupRole] = useState<UserRole>("user");

  // Edit profile state
  const [editUsername, setEditUsername] = useState("");
  const [editBio, setEditBio] = useState("");
  const [editLocation, setEditLocation] = useState("");
  const [editLoading, setEditLoading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  // Admin users state
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [adminLoading, setAdminLoading] = useState(false);
  const [usersFilter, setUsersFilter] = useState<"all" | "admin" | "user" | "suspended">("all");

  // Intercept/toast triggers
  const [toasts, setToasts] = useState<Toast[]>([]);

  // Add toast helper
  const addToast = (type: "success" | "error" | "info", message: string) => {
    const id = Math.random().toString(36).substr(2, 9);
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  };

  // --- INITIAL VERIFICATION / BOOTSTRAP ---
  useEffect(() => {
    const verifySession = async () => {
      const token = localStorage.getItem("jwt_token");
      if (!token) {
        setAuthState((prev) => ({ ...prev, loading: false }));
        return;
      }

      try {
        const response = await fetch("/api/auth/me", {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (response.ok) {
          const { user } = await response.json();
          setAuthState({
            token,
            user,
            loading: false,
          });
          setActiveView("dashboard");
          // If admin, preset tab to profile but pre-fetch users if applicable
          if (user.role === "admin") {
            fetchUsersList(token);
          }
        } else {
          // Token expired or invalid
          localStorage.removeItem("jwt_token");
          localStorage.removeItem("jwt_user");
          setAuthState({ token: null, user: null, loading: false });
          addToast("error", "Your session has expired. Please authenticate again.");
        }
      } catch (err) {
        console.error("Session verification error:", err);
        setAuthState((prev) => ({ ...prev, loading: false }));
      }
    };

    verifySession();
  }, []);

  // Sync edits
  useEffect(() => {
    if (authState.user) {
      setEditUsername(authState.user.username);
      setEditBio(authState.user.bio || "");
      setEditLocation(authState.user.location || "");
    }
  }, [authState.user]);

  // Fetch users (admin only)
  const fetchUsersList = async (tokenOverride?: string) => {
    const token = tokenOverride || authState.token;
    if (!token) return;

    setAdminLoading(true);
    try {
      const response = await fetch("/api/users", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const { users } = await response.json();
        setAllUsers(users);
      } else {
        const data = await response.json();
        addToast("error", data.error || "Failed to load registered system pool.");
      }
    } catch (err) {
      addToast("error", "Failed to retrieve user registry.");
    } finally {
      setAdminLoading(false);
    }
  };

  // --- AUTH CRUD HANDLERS ---
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginEmail || !loginPassword) {
      addToast("error", "Please provide email and password details.");
      return;
    }

    setAuthLoading(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });

      const data = await response.json();

      if (response.ok) {
        localStorage.setItem("jwt_token", data.token);
        localStorage.setItem("jwt_user", JSON.stringify(data.user));

        setAuthState({
          token: data.token,
          user: data.user,
          loading: false,
        });

        addToast("success", `Welcome back, ${data.user.username}!`);
        setActiveView("dashboard");
        
        // Refresh credentials if administrator
        if (data.user.role === "admin") {
          fetchUsersList(data.token);
          setActiveTab("profile");
        } else {
          setActiveTab("profile");
        }
        
        // Reset forms
        setLoginEmail("");
        setLoginPassword("");
      } else {
        addToast("error", data.error || "Authentication failed.");
      }
    } catch (err) {
      addToast("error", "An error occurred during authentication.");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signupUsername || !signupEmail || !signupPassword) {
      addToast("error", "Please fill out all credential spaces.");
      return;
    }

    setAuthLoading(true);
    try {
      const response = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: signupUsername,
          email: signupEmail,
          password: signupPassword,
          role: signupRole,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        localStorage.setItem("jwt_token", data.token);
        localStorage.setItem("jwt_user", JSON.stringify(data.user));

        setAuthState({
          token: data.token,
          user: data.user,
          loading: false,
        });

        addToast("success", "Account created successfully!");
        setActiveView("dashboard");
        setActiveTab("profile");

        if (data.user.role === "admin") {
          fetchUsersList(data.token);
        }

        // Reset fields
        setSignupUsername("");
        setSignupEmail("");
        setSignupPassword("");
        setSignupRole("user");
      } else {
        addToast("error", data.error || "Signup attempt was rejected.");
      }
    } catch (err) {
      addToast("error", "An error occurred during registration.");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("jwt_token");
    localStorage.removeItem("jwt_user");
    setAuthState({
      token: null,
      user: null,
      loading: false,
    });
    setAllUsers([]);
    addToast("info", "Successfully logged out of security session.");
    setActiveView("login");
  };

  // --- USER PROFILE ACTIONS ---
  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editUsername) {
      addToast("error", "Display name cannot be empty.");
      return;
    }

    setEditLoading(true);
    try {
      const response = await fetch("/api/profile", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authState.token}`,
        },
        body: JSON.stringify({
          username: editUsername,
          bio: editBio,
          location: editLocation,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        localStorage.setItem("jwt_user", JSON.stringify(data.user));
        setAuthState((prev) => ({ ...prev, user: data.user }));
        addToast("success", "Profile updated successfully!");
        setIsEditing(false);
      } else {
        addToast("error", data.error || "Profile update failed.");
      }
    } catch (err) {
      addToast("error", "An error occurred while updating profile.");
    } finally {
      setEditLoading(false);
    }
  };

  // --- ADMIN PRIVILEGED CRUD ACTIONS ---
  const handleToggleUserRole = async (targetUser: User) => {
    const newRole = targetUser.role === "admin" ? "user" : "admin";
    
    // Safety check path
    if (targetUser.id === authState.user?.id) {
      addToast("error", "You cannot demote yourself to prevent complete administrative lockouts.");
      return;
    }

    try {
      const response = await fetch(`/api/users/${targetUser.id}/role`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authState.token}`,
        },
        body: JSON.stringify({ role: newRole }),
      });

      const data = await response.json();

      if (response.ok) {
        addToast("success", `${targetUser.username}'s privilege swapped to ${newRole}.`);
        setAllUsers((prev) =>
          prev.map((u) => (u.id === targetUser.id ? { ...u, role: newRole } : u))
        );
      } else {
        addToast("error", data.error || "Failed to update role tier.");
      }
    } catch (err) {
      addToast("error", "Error connecting to user update endpoints.");
    }
  };

  const handleToggleUserStatus = async (targetUser: User) => {
    const newStatus = targetUser.status === "active" ? "suspended" : "active";

    // Safety check path
    if (targetUser.id === authState.user?.id) {
      addToast("error", "You cannot suspend your own credentials.");
      return;
    }

    try {
      const response = await fetch(`/api/users/${targetUser.id}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authState.token}`,
        },
        body: JSON.stringify({ status: newStatus }),
      });

      const data = await response.json();

      if (response.ok) {
        addToast("success", `${targetUser.username} status set to ${newStatus}.`);
        setAllUsers((prev) =>
          prev.map((u) => (u.id === targetUser.id ? { ...u, status: newStatus } : u))
        );
      } else {
        addToast("error", data.error || "Failed to alter user ban-status.");
      }
    } catch (err) {
      addToast("error", "Error during user status updating.");
    }
  };

  const handleDeleteUser = async (targetUser: User) => {
    if (targetUser.id === authState.user?.id) {
      addToast("error", "Self-deletion is locked out to protect accessibility.");
      return;
    }

    if (!confirm(`Are you sure you want to permanently delete user ${targetUser.username}?`)) {
      return;
    }

    try {
      const response = await fetch(`/api/users/${targetUser.id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${authState.token}`,
        },
      });

      const data = await response.json();

      if (response.ok) {
        addToast("success", `${targetUser.username} deleted from network.`);
        setAllUsers((prev) => prev.filter((u) => u.id !== targetUser.id));
      } else {
        addToast("error", data.error || "Failed to remove identity.");
      }
    } catch (err) {
      addToast("error", "Error during identity removal process.");
    }
  };

  // --- JWT DECODER LOGIC ACCENTS ---
  const decodeJWT = (tokenStr: string | null) => {
    if (!tokenStr) return { header: {}, payload: {}, raw: "" };
    try {
      const parts = tokenStr.split(".");
      if (parts.length !== 3) return { header: {}, payload: {}, raw: tokenStr };
      
      const headerDecoded = JSON.parse(atob(parts[0]));
      const payloadDecoded = JSON.parse(atob(parts[1]));

      return {
        header: headerDecoded,
        payload: payloadDecoded,
        signature: parts[2],
        raw: tokenStr
      };
    } catch (e) {
      return { header: { error: "Unparseable JWT Format" }, payload: {}, raw: tokenStr || "" };
    }
  };

  const jwtInfo = decodeJWT(authState.token);

  // --- FILTERED USER REGISTRY FOR ADMINS ---
  const filteredUsers = allUsers.filter((u) => {
    if (usersFilter === "all") return true;
    if (usersFilter === "admin") return u.role === "admin";
    if (usersFilter === "user") return u.role === "user";
    if (usersFilter === "suspended") return u.status === "suspended";
    return true;
  });

  // --- HELPERS ---
  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((p) => p[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  // --- LOADING PLACEHOLDER FOR INITIAL BOOTSTRAP ---
  if (authState.loading) {
    return (
      <div className="min-h-screen flex flex-col justify-center items-center bg-slate-950 text-slate-100">
        <Loader2 className="w-12 h-12 text-blue-500 animate-spin mb-4" />
        <h1 className="text-xl font-medium tracking-wide">Securing Gateway Session...</h1>
        <p className="text-sm text-slate-400 mt-2">Checking JSON Web Token integrity</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 font-sans text-slate-50 relative overflow-x-hidden selection:bg-blue-600/30 selection:text-blue-250">
      
      {/* Dynamic Background Accents */}
      <div className="absolute top-0 left-0 right-0 h-96 bg-gradient-to-b from-blue-900/10 via-transparent to-transparent pointer-events-none" />
      <div className="absolute top-48 left-1/2 -translate-x-1/2 w-[500px] h-[500px] bg-indigo-500/5 rounded-full filter blur-[120px] pointer-events-none" />

      {/* Toast Notification HUD */}
      <div className="fixed top-6 right-6 z-50 flex flex-col gap-3 max-w-sm w-full pointer-events-none" id="toasts-hub">
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: -20, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              className={`p-4 rounded-xl shadow-2xl flex items-start gap-3 backdrop-blur-md border pointer-events-auto ${
                toast.type === "success"
                  ? "bg-emerald-950/95 border-emerald-500/30 text-emerald-100"
                  : toast.type === "error"
                  ? "bg-rose-950/95 border-rose-500/30 text-rose-100"
                  : "bg-slate-900/95 border-slate-700/30 text-slate-100"
              }`}
            >
              <div className="mt-0.5">
                {toast.type === "success" && <CheckCircle className="w-5 h-5 text-emerald-400" id={`toast-success-${toast.id}`} />}
                {toast.type === "error" && <XCircle className="w-5 h-5 text-rose-400" id={`toast-error-${toast.id}`} />}
                {toast.type === "info" && <Fingerprint className="w-5 h-5 text-blue-400" id={`toast-info-${toast.id}`} />}
              </div>
              <p className="text-sm font-medium pr-2 leading-relaxed">{toast.message}</p>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Main Container Wrapper */}
      <div className="max-w-6xl mx-auto px-4 py-8 relative z-10 flex flex-col min-h-screen">
        
        {/* APP HEADER */}
        <header className="flex justify-between items-center mb-10 border-b border-slate-800 pb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-500/20 text-white" id="brand-logo">
              <Shield className="w-5.5 h-5.5" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-white mb-0.5">Identity Hub</h1>
              <p className="text-xs text-slate-400 font-mono tracking-widest uppercase">JWT Secure Gateway</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {authState.user ? (
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-3 bg-slate-900 px-3.5 py-1.5 rounded-xl border border-slate-800">
                  <div className="w-7 h-7 rounded-lg bg-teal-500/10 text-teal-400 flex items-center justify-center font-bold text-xs uppercase" id="avatar-preview">
                    {getInitials(authState.user.username)}
                  </div>
                  <div className="text-left hidden sm:block">
                    <p className="text-xs font-semibold text-slate-200 line-clamp-1">{authState.user.username}</p>
                    <p className="text-[10px] text-slate-400 font-mono lowercase line-clamp-1">{authState.user.email}</p>
                  </div>
                  <span className={`text-[10px] px-2 py-0.5 font-bold uppercase rounded-md ${
                    authState.user.role === "admin" 
                      ? "bg-rose-500/10 text-rose-400 border border-rose-500/20" 
                      : "bg-blue-500/10 text-blue-400 border border-blue-500/20"
                  }`}>
                    {authState.user.role}
                  </span>
                </div>
                <button
                  onClick={handleLogout}
                  className="flex items-center gap-2 text-xs bg-slate-800 hover:bg-rose-950/40 hover:text-rose-400 hover:border-rose-500/30 border border-slate-700 px-3 py-2 rounded-xl transition duration-250 cursor-pointer"
                  id="logout-btn"
                >
                  <LogOut className="w-4 h-4" />
                  <span className="hidden sm:inline">Sign Out</span>
                </button>
              </div>
            ) : (
              <div className="flex gap-2">
                <button
                  onClick={() => { setActiveView("login"); }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition ${
                    activeView === "login" 
                      ? "bg-blue-600/20 text-blue-400 border border-blue-500/30" 
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                  id="tab-view-login-btn"
                >
                  Authenticate
                </button>
                <button
                  onClick={() => { setActiveView("signup"); }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition ${
                    activeView === "signup" 
                      ? "bg-blue-600/20 text-blue-400 border border-blue-500/30" 
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                  id="tab-view-signup-btn"
                >
                  Register
                </button>
              </div>
            )}
          </div>
        </header>

        {/* FRONTEND CORE PANEL ROUTING */}
        <main className="flex-1 flex flex-col justify-center">
          
          {/* --- VIEW 1 & 2: LOGIN & SIGNUP FORMS (UNAUTHENTICATED) --- */}
          {(activeView === "login" || activeView === "signup") && !authState.user && (
            <div className="flex justify-center items-center py-6">
              <motion.div 
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
                className="bg-slate-900 border border-slate-800 p-8 rounded-2xl w-full max-w-md shadow-2xl relative overflow-hidden"
                id="auth-panel-card"
              >
                {/* Visual Accent Bar */}
                <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-blue-500 via-indigo-500 to-teal-500" />
                
                {activeView === "login" ? (
                  <>
                    <div className="text-center mb-6">
                      <div className="w-12 h-12 rounded-full bg-blue-500/10 text-blue-400 flex items-center justify-center mx-auto mb-3 border border-blue-500/20">
                        <Lock className="w-5 h-5" />
                      </div>
                      <h2 className="text-2xl font-bold text-white tracking-tight">Identity Gateway</h2>
                      <p className="text-slate-400 text-sm mt-1.5">Sign in to claim your JWT & access telemetry.</p>
                    </div>

                    <form onSubmit={handleLogin} className="space-y-4" id="login-form">
                      <div>
                        <label className="block text-xs font-semibold text-slate-400 tracking-wider uppercase mb-1.5 font-mono">Email Address</label>
                        <div className="relative">
                          <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 w-4.5 h-4.5" />
                          <input
                            type="email"
                            required
                            placeholder="admin@example.com (or signup)"
                            value={loginEmail}
                            onChange={(e) => setLoginEmail(e.target.value)}
                            className="bg-slate-950/80 w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-800 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-blue-500/80 focus:ring-2 focus:ring-blue-500/10 transition"
                            id="login-email-input"
                          />
                        </div>
                      </div>

                      <div>
                        <div className="flex justify-between items-center mb-1.5">
                          <label className="block text-xs font-semibold text-slate-400 tracking-wider uppercase font-mono">Password</label>
                          <span className="text-[10px] text-slate-500 font-mono">Defaults: adminpassword / userpassword</span>
                        </div>
                        <div className="relative">
                          <Key className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 w-4.5 h-4.5" />
                          <input
                            type="password"
                            required
                            placeholder="••••••••••••"
                            value={loginPassword}
                            onChange={(e) => setLoginPassword(e.target.value)}
                            className="bg-slate-950/80 w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-800 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-blue-500/80 focus:ring-2 focus:ring-blue-500/10 transition"
                            id="login-password-input"
                          />
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={authLoading}
                        className="w-full mt-6 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-sm font-semibold py-2.5 rounded-xl shadow-lg shadow-blue-500/15 flex items-center justify-center gap-2 cursor-pointer duration-200 disabled:opacity-50"
                        id="login-submit-btn"
                      >
                        {authLoading ? (
                          <>
                            <Loader2 className="w-4.5 h-4.5 animate-spin" />
                            Establishing Secure Handshake...
                          </>
                        ) : (
                          <>
                            Authenticate Security Token
                          </>
                        )}
                      </button>
                    </form>

                    <div className="mt-6 pt-5 border-t border-slate-800 text-center">
                      <p className="text-slate-400 text-xs">
                        Don't have an active tenant identity?{" "}
                        <button
                          onClick={() => { setActiveView("signup"); }}
                          className="text-blue-400 font-semibold hover:underline bg-transparent border-none cursor-pointer"
                          id="swap-to-signup-btn"
                        >
                          Register Tenant
                        </button>
                      </p>
                    </div>

                    {/* Pre-seed Credentials Quick Login Panel */}
                    <div className="mt-5 p-3.5 bg-slate-950 border border-slate-850 rounded-xl">
                      <div className="flex items-center gap-1.5 mb-2 text-xs font-bold text-amber-400">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>Instant Access Evaluation Nodes:</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-[11px] font-mono leading-tight">
                        <button
                          type="button"
                          onClick={() => {
                            setLoginEmail("admin@example.com");
                            setLoginPassword("adminpassword");
                            addToast("info", "Form prefilled with Admin credentials. Click 'Authenticate'.");
                          }}
                          className="p-1 px-2 border border-slate-700/60 hover:border-amber-400/50 hover:bg-amber-400/5 bg-slate-900 rounded text-amber-100 flex flex-col items-start duration-200 text-left"
                          id="fill-admin-creds-btn"
                        >
                          <span className="font-bold text-slate-300">★ SYSTEM ADMIN</span>
                          <span className="text-slate-500">U: admin@example.com</span>
                          <span className="text-slate-500">P: adminpassword</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setLoginEmail("user@example.com");
                            setLoginPassword("userpassword");
                            addToast("info", "Form prefilled with Normal User credentials. Click 'Authenticate'.");
                          }}
                          className="p-1 px-2 border border-slate-700/60 hover:border-emerald-400/50 hover:bg-emerald-400/5 bg-slate-900 rounded text-emerald-100 flex flex-col items-start duration-200 text-left"
                          id="fill-user-creds-btn"
                        >
                          <span className="font-bold text-slate-300">✿ ALEX RIVERA (USER)</span>
                          <span className="text-slate-500">U: user@example.com</span>
                          <span className="text-slate-500">P: userpassword</span>
                        </button>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="text-center mb-6">
                      <div className="w-12 h-12 rounded-full bg-emerald-500/10 text-emerald-400 flex items-center justify-center mx-auto mb-3 border border-emerald-500/20">
                        <PlusCircle className="w-5 h-5" />
                      </div>
                      <h2 className="text-2xl font-bold text-white tracking-tight">Register identity</h2>
                      <p className="text-slate-400 text-sm mt-1.5">Create a login profile with specific metadata.</p>
                    </div>

                    <form onSubmit={handleSignup} className="space-y-4" id="signup-form">
                      <div>
                        <label className="block text-xs font-semibold text-slate-400 tracking-wider uppercase mb-1.5 font-mono">Full Name</label>
                        <div className="relative">
                          <UserIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 w-4.5 h-4.5" />
                          <input
                            type="text"
                            required
                            placeholder="John Doe"
                            value={signupUsername}
                            onChange={(e) => setSignupUsername(e.target.value)}
                            className="bg-slate-950/80 w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-800 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-emerald-500/80 focus:ring-2 focus:ring-emerald-500/10 transition"
                            id="signup-username-input"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-400 tracking-wider uppercase mb-1.5 font-mono">Email Address</label>
                        <div className="relative">
                          <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 w-4.5 h-4.5" />
                          <input
                            type="email"
                            required
                            placeholder="john@example.com"
                            value={signupEmail}
                            onChange={(e) => setSignupEmail(e.target.value)}
                            className="bg-slate-950/80 w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-800 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-emerald-500/80 focus:ring-2 focus:ring-emerald-500/10 transition"
                            id="signup-email-input"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-400 tracking-wider uppercase mb-1.5 font-mono">Password</label>
                        <div className="relative">
                          <Key className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 w-4.5 h-4.5" />
                          <input
                            type="password"
                            required
                            placeholder="••••••••••••"
                            value={signupPassword}
                            onChange={(e) => setSignupPassword(e.target.value)}
                            className="bg-slate-950/80 w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-800 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-emerald-500/80 focus:ring-2 focus:ring-emerald-500/10 transition"
                            id="signup-password-input"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-400 tracking-wider uppercase mb-1.5 font-mono">Assign Privilege Level</label>
                        <div className="grid grid-cols-2 gap-3" id="signup-role-selector">
                          <button
                            type="button"
                            onClick={() => setSignupRole("user")}
                            className={`flex items-center justify-center gap-2 py-2.5 rounded-xl border text-xs font-bold cursor-pointer transition ${
                              signupRole === "user"
                                ? "bg-blue-500/15 border-blue-500/40 text-blue-300"
                                : "bg-slate-950/80 border-slate-800 text-slate-400 hover:bg-slate-900"
                            }`}
                            id="signup-role-user-btn"
                          >
                            <UserIcon className="w-4 h-4" />
                            Client User
                          </button>
                          <button
                            type="button"
                            onClick={() => setSignupRole("admin")}
                            className={`flex items-center justify-center gap-2 py-2.5 rounded-xl border text-xs font-bold cursor-pointer transition ${
                              signupRole === "admin"
                                ? "bg-rose-500/15 border-rose-500/40 text-rose-300"
                                : "bg-slate-950/80 border-slate-800 text-slate-400 hover:bg-slate-900"
                            }`}
                            id="signup-role-admin-btn"
                          >
                            <Shield className="w-4 h-4" />
                            Administrator
                          </button>
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={authLoading}
                        className="w-full mt-6 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-sm font-semibold py-2.5 rounded-xl shadow-lg shadow-emerald-500/15 flex items-center justify-center gap-2 cursor-pointer duration-200 disabled:opacity-50"
                        id="signup-submit-btn"
                      >
                        {authLoading ? (
                          <>
                            <Loader2 className="w-4.5 h-4.5 animate-spin" />
                            Signing Up Identity Payload...
                          </>
                        ) : (
                          <>
                            Provision Tenant Account
                          </>
                        )}
                      </button>
                    </form>

                    <div className="mt-6 pt-5 border-t border-slate-800 text-center">
                      <p className="text-slate-400 text-xs">
                        Already have an active identity?{" "}
                        <button
                          onClick={() => { setActiveView("login"); }}
                          className="text-emerald-400 font-semibold hover:underline bg-transparent border-none cursor-pointer"
                          id="swap-to-login-btn"
                        >
                          Access Gateway
                        </button>
                      </p>
                    </div>
                  </>
                )}
              </motion.div>
            </div>
          )}

          {/* --- VIEW 3: SYSTEM DASHBOARD (AUTHENTICATED) --- */}
          {activeView === "dashboard" && authState.user && (
            <div className="space-y-6">
              
              {/* DASHBOARD NAV TABS */}
              <div className="flex border-b border-slate-800 text-sm gap-2">
                <button
                  onClick={() => setActiveTab("profile")}
                  className={`flex items-center gap-2 py-3 px-4 border-b-2 font-medium cursor-pointer transition ${
                    activeTab === "profile"
                      ? "border-blue-500 text-white font-bold"
                      : "border-transparent text-slate-400 hover:text-slate-200 hover:border-slate-800"
                  }`}
                  id="tab-profile-btn"
                >
                  <UserIcon className="w-4.5 h-4.5" />
                  My Session Profile
                </button>

                {authState.user.role === "admin" && (
                  <button
                    onClick={() => {
                      setActiveTab("admin");
                      fetchUsersList();
                    }}
                    className={`flex items-center gap-2 py-3 px-4 border-b-2 font-medium cursor-pointer transition ${
                      activeTab === "admin"
                        ? "border-rose-500 text-rose-400 font-bold"
                        : "border-transparent text-slate-400 hover:text-slate-200 hover:border-slate-850"
                    }`}
                    id="tab-admin-control-btn"
                  >
                    <Shield className="w-4.5 h-4.5 text-rose-500" />
                    System User Manager
                    <span className="bg-rose-500/10 text-rose-400 text-[10px] px-1.5 py-0.5 rounded-full ml-1 border border-rose-500/20 font-mono">
                      Admin Page
                    </span>
                  </button>
                )}

                <button
                  onClick={() => setActiveTab("jwt")}
                  className={`flex items-center gap-2 py-3 px-4 border-b-2 font-medium cursor-pointer transition ${
                    activeTab === "jwt"
                      ? "border-indigo-500 text-indigo-400 font-bold"
                      : "border-transparent text-slate-400 hover:text-slate-200 hover:border-slate-800"
                  }`}
                  id="tab-jwt-decoder-btn"
                >
                  <Code className="w-4.5 h-4.5" />
                  View JWT Decoded
                </button>
              </div>

              {/* TAB SECTIONS RENDERING AREA */}
              <AnimatePresence mode="wait">
                
                {/* --- TAB A: MY SESSION PROFILE & EDIT CAPABILITY --- */}
                {activeTab === "profile" && (
                  <motion.div
                    key="profile-tab"
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.98 }}
                    transition={{ duration: 0.2 }}
                    className="grid grid-cols-1 md:grid-cols-3 gap-6"
                    id="tab-profile-content"
                  >
                    {/* Left Column: ID Badge & Quick Metrics */}
                    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 flex flex-col items-center justify-between shadow-xl relative overflow-hidden">
                      <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/5 rounded-full filter blur-xl pointer-events-none" />
                      
                      <div className="text-center w-full mt-4">
                        <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center font-bold text-2xl uppercase mx-auto mb-4 relative group" id="profile-avatar">
                          {getInitials(authState.user.username)}
                          <div className="absolute inset-0 bg-black/40 rounded-2xl opacity-0 group-hover:opacity-100 flex items-center justify-center text-xs transition duration-200">
                            Token User
                          </div>
                        </div>
                        
                        <h3 className="text-lg font-bold text-white tracking-tight leading-snug">{authState.user.username}</h3>
                        <p className="text-xs text-slate-400 font-mono tracking-wide mt-1 lowercase truncate">{authState.user.email}</p>
                        
                        <div className="flex justify-center gap-2 mt-4">
                          <span className={`text-[10px] px-2.5 py-1 rounded-full font-bold uppercase ${
                            authState.user.role === "admin"
                              ? "bg-rose-500/10 text-rose-400 border border-rose-500/20"
                              : "bg-blue-500/10 text-blue-400 border border-blue-500/20"
                          }`}>
                            {authState.user.role === "admin" ? "★ Admin" : "Client User"}
                          </span>

                          <span className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[10px] px-2.5 py-1 rounded-full font-bold uppercase flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                            {authState.user.status}
                          </span>
                        </div>
                      </div>

                      <div className="w-full border-t border-slate-800/80 my-5 pt-4 space-y-3.5 text-xs text-slate-300">
                        <div className="flex justify-between items-center bg-slate-950/50 p-2.5 rounded-xl border border-slate-850/60 font-mono">
                          <span className="text-slate-500">USER ID</span>
                          <span className="text-[10px] text-slate-400 font-bold select-all truncate max-w-[140px]">{authState.user.id}</span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-slate-500 flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" /> Registered At</span>
                          <span className="text-slate-300 font-medium">
                            {new Date(authState.user.createdAt).toLocaleDateString(undefined, {
                              year: "numeric",
                              month: "short",
                              day: "numeric"
                            })}
                          </span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-slate-500 flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5" /> Current Locale</span>
                          <span className="text-slate-300 font-medium">{authState.user.location || "Not set"}</span>
                        </div>
                      </div>

                      <div className="w-full">
                        <button
                          onClick={() => setIsEditing(!isEditing)}
                          className={`w-full py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer ${
                            isEditing 
                              ? "bg-slate-800 text-slate-300"
                              : "bg-blue-600/10 text-blue-400 hover:bg-blue-600/15 border border-blue-500/20"
                          }`}
                          id="toggle-edit-profile-btn"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          {isEditing ? "Close Profile Forms" : "Edit Profile Details"}
                        </button>
                      </div>
                    </div>

                    {/* Center Column & Right Column: Interactive Profile forms / Profile display info */}
                    <div className="md:col-span-2 space-y-6">
                      
                      {/* Interactive edit view or display view */}
                      {isEditing ? (
                        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl" id="profile-edit-panel">
                          <div className="flex items-center gap-2 mb-6">
                            <Edit3 className="w-5 h-5 text-blue-400" />
                            <h3 className="text-md font-bold text-white">Update Session Profile Metadata</h3>
                          </div>

                          <form onSubmit={handleUpdateProfile} className="space-y-4">
                            <div>
                              <label className="block text-xs font-semibold text-slate-400 tracking-wider uppercase mb-1.5 font-mono">Display Username</label>
                              <input
                                type="text"
                                required
                                value={editUsername}
                                onChange={(e) => setEditUsername(e.target.value)}
                                className="bg-slate-950 w-full px-4 py-2.5 rounded-xl border border-slate-800 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-blue-500 transition"
                                id="edit-username-input"
                              />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                              <div>
                                <label className="block text-xs font-semibold text-slate-400 tracking-wider uppercase mb-1.5 font-mono">My Locale (Location)</label>
                                <input
                                  type="text"
                                  placeholder="e.g. London, UK"
                                  value={editLocation}
                                  onChange={(e) => setEditLocation(e.target.value)}
                                  className="bg-slate-950 w-full px-4 py-2.5 rounded-xl border border-slate-800 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-blue-500 transition"
                                  id="edit-location-input"
                                />
                              </div>
                              <div>
                                <label className="block text-xs font-semibold text-slate-400 tracking-wider uppercase mb-1.5 font-mono">Session Access Level</label>
                                <input
                                  type="text"
                                  disabled
                                  value={authState.user.role === "admin" ? "Administrative Root" : "Standard API Tenant Block"}
                                  className="bg-slate-950/40 w-full px-4 py-2.5 rounded-xl border border-slate-850 text-sm text-slate-500 font-mono"
                                />
                              </div>
                            </div>

                            <div>
                              <label className="block text-xs font-semibold text-slate-400 tracking-wider uppercase mb-1.5 font-mono">Personal Biography</label>
                              <textarea
                                rows={3}
                                placeholder="Describe your department workload, responsibilities, or about yourself."
                                value={editBio}
                                onChange={(e) => setEditBio(e.target.value)}
                                className="bg-slate-950 w-full px-4 py-2.5 rounded-xl border border-slate-800 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-blue-500 transition"
                                id="edit-bio-input"
                              />
                            </div>

                            <div className="flex gap-2 justify-end pt-2">
                              <button
                                type="button"
                                onClick={() => setIsEditing(false)}
                                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white transition duration-200 cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="submit"
                                disabled={editLoading}
                                className="bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold px-4 py-2 rounded-xl shadow-lg shadow-blue-500/10 flex items-center gap-1.5 cursor-pointer duration-200"
                                id="save-profile-btn"
                              >
                                {editLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                                Commit Metadata
                              </button>
                            </div>
                          </form>
                        </div>
                      ) : (
                        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-6" id="profile-display-panel">
                          <div>
                            <h3 className="text-md font-bold text-white tracking-tight mb-2">Workspace Biography</h3>
                            {authState.user.bio ? (
                              <p className="text-slate-300 text-sm leading-relaxed whitespace-pre-line bg-slate-950/40 p-4 rounded-xl border border-slate-850">
                                {authState.user.bio}
                              </p>
                            ) : (
                              <div className="bg-slate-950/20 border border-dashed border-slate-800 rounded-xl p-6 text-center text-slate-500 text-xs">
                                No workspace biography declared yet. Click 'Edit Profile Details' above to customize your bio.
                              </div>
                            )}
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="bg-slate-950/70 border border-slate-850 p-4 rounded-xl">
                              <span className="text-[10px] text-slate-500 tracking-wider uppercase font-mono font-bold block mb-1">Account Permissions Hierarchy</span>
                              <p className="text-sm text-slate-200 font-semibold flex items-center gap-1.5">
                                <Shield className={`w-4 h-4 ${authState.user.role === "admin" ? "text-rose-400" : "text-blue-400"}`} />
                                {authState.user.role === "admin" ? "Super Admin Access Level" : "Standard Tenant Read/Write"}
                              </p>
                              <p className="text-slate-400 text-xs mt-1.5 leading-relaxed">
                                {authState.user.role === "admin" 
                                  ? "Full control over user lifecycle, identity promotions, status lockouts, and network tables." 
                                  : "Restricted to local telemetry, self-owned session updates, and general secure token logs."
                                }
                              </p>
                            </div>

                            <div className="bg-slate-950/70 border border-slate-850 p-4 rounded-xl">
                              <span className="text-[10px] text-slate-500 tracking-wider uppercase font-mono font-bold block mb-1">JSON Web Token Status</span>
                              <p className="text-sm text-emerald-400 font-semibold flex items-center gap-1.5 font-mono">
                                <Key className="w-4 h-4" />
                                VALID_SESSION_ACTIVE
                              </p>
                              <p className="text-slate-400 text-xs mt-1.5 leading-relaxed">
                                Signed algorithm: HMAC-SHA256, issued for 24 hours. Token is safely nested in browser header handshakes on every payload transaction.
                              </p>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Decoded JWT overview card */}
                      <div className="bg-indigo-950/15 border border-indigo-900/30 rounded-2xl p-5 flex items-start gap-4">
                        <div className="bg-indigo-500/15 p-2 rounded-xl text-indigo-400 border border-indigo-500/20 hidden sm:block">
                          <Fingerprint className="w-5 h-5" />
                        </div>
                        <div>
                          <h4 className="text-xs font-mono font-bold text-indigo-300 uppercase tracking-widest">Active Token Cryptography</h4>
                          <h3 className="text-sm font-bold text-slate-200 mt-1">Bearer Auth Flow Enabled</h3>
                          <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                            Your server-generated token authorizes you. Click the <span className="text-indigo-400 font-mono">View JWT Decoded</span> tab at the top of the dashboard to break open the cryptographic envelope and look inside!
                          </p>
                        </div>
                      </div>

                    </div>
                  </motion.div>
                )}

                {/* --- TAB B: ADMIN CONTROL CONSOLE (ADMIN EXCLUSIVE) --- */}
                {activeTab === "admin" && authState.user.role === "admin" && (
                  <motion.div
                    key="admin-tab"
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.98 }}
                    transition={{ duration: 0.2 }}
                    className="space-y-6"
                    id="tab-admin-content"
                  >
                    {/* Admin Board Metadata Cards */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      
                      <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl">
                        <p className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider">Tenant Pool Count</p>
                        <p className="text-2xl font-black text-white mt-1">{allUsers.length}</p>
                        <p className="text-[10px] text-slate-500 font-medium mt-1">Registered users</p>
                      </div>

                      <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl">
                        <p className="text-[10px] font-mono font-bold text-indigo-400 uppercase tracking-wider">System Admins</p>
                        <p className="text-2xl font-black text-indigo-400 mt-1">
                          {allUsers.filter(u => u.role === "admin").length}
                        </p>
                        <p className="text-[10px] text-slate-500 font-medium mt-1">Privileged nodes</p>
                      </div>

                      <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl">
                        <p className="text-[10px] font-mono font-bold text-emerald-400 uppercase tracking-wider">Healthy Pools</p>
                        <p className="text-2xl font-black text-emerald-400 mt-1">
                          {allUsers.filter(u => u.status === "active").length}
                        </p>
                        <p className="text-[10px] text-slate-500 font-medium mt-1">Active clearance</p>
                      </div>

                      <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl">
                        <p className="text-[10px] font-mono font-bold text-rose-400 uppercase tracking-wider">Lockout Bans</p>
                        <p className="text-2xl font-black text-rose-400 mt-1">
                          {allUsers.filter(u => u.status === "suspended").length}
                        </p>
                        <p className="text-[10px] text-slate-500 font-medium mt-1">Suspended identities</p>
                      </div>

                    </div>

                    {/* Registry filters and reload button */}
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-slate-900 border border-slate-850 p-4 rounded-2xl shadow-lg">
                      <div className="flex items-center gap-2">
                        <Shield className="w-5 h-5 text-rose-500" />
                        <h3 className="text-sm font-bold text-white uppercase tracking-wider font-mono">Tenant Authority Registry</h3>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                        <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs">
                          <button
                            onClick={() => setUsersFilter("all")}
                            className={`px-3 py-1.5 rounded-lg font-medium cursor-pointer transition ${
                              usersFilter === "all" ? "bg-slate-800 text-white font-bold" : "text-slate-400 hover:text-slate-200"
                            }`}
                          >
                            All
                          </button>
                          <button
                            onClick={() => setUsersFilter("admin")}
                            className={`px-3 py-1.5 rounded-lg font-medium cursor-pointer transition ${
                              usersFilter === "admin" ? "bg-rose-500/10 text-rose-400 font-bold" : "text-slate-400 hover:text-slate-200"
                            }`}
                          >
                            Admins
                          </button>
                          <button
                            onClick={() => setUsersFilter("user")}
                            className={`px-3 py-1.5 rounded-lg font-medium cursor-pointer transition ${
                              usersFilter === "user" ? "bg-blue-500/10 text-blue-400 font-bold" : "text-slate-400 hover:text-slate-200"
                            }`}
                          >
                            Clients
                          </button>
                          <button
                            onClick={() => setUsersFilter("suspended")}
                            className={`px-3 py-1.5 rounded-lg font-medium cursor-pointer transition ${
                              usersFilter === "suspended" ? "bg-amber-500/10 text-amber-400 font-bold" : "text-slate-400 hover:text-slate-200"
                            }`}
                          >
                            Suspended
                          </button>
                        </div>

                        <button
                          onClick={() => fetchUsersList()}
                          disabled={adminLoading}
                          className="p-2 border border-slate-850 hover:bg-slate-800 rounded-xl transition cursor-pointer text-slate-400"
                          title="Refresh user list"
                          id="admin-refresh-registry-btn"
                        >
                          <RefreshCw className={`w-4 h-4 ${adminLoading ? "animate-spin text-white" : ""}`} />
                        </button>
                      </div>
                    </div>

                    {/* Database Table view container */}
                    <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl" id="admin-user-table-card">
                      
                      {adminLoading && allUsers.length === 0 ? (
                        <div className="p-12 text-center text-slate-400 flex flex-col items-center">
                          <Loader2 className="w-8 h-8 text-rose-500 animate-spin mb-3" />
                          <p className="text-sm">Retrieving system identity arrays...</p>
                        </div>
                      ) : filteredUsers.length === 0 ? (
                        <div className="p-12 text-center text-slate-400 font-mono text-xs">
                          NO IDENTITY PATH MATCHES SELECTIVE FILTER TARGETS.
                        </div>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left border-collapse" id="admin-users-table">
                            <thead>
                              <tr className="border-b border-slate-800 bg-slate-950/60 font-mono text-slate-500 text-[10px] tracking-wider font-bold">
                                <th className="p-4 pl-6">TENANT USERNAME</th>
                                <th className="p-4">EMAIL ID</th>
                                <th className="p-4">ROLE LEVEL</th>
                                <th className="p-4">HEALTH STATUS</th>
                                <th className="p-4">ID SCHEME / CREATED</th>
                                <th className="p-4 text-right pr-6">ADMINISTRATIVE CONTROLS</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-850/60 text-xs text-slate-350">
                              {filteredUsers.map((user) => (
                                <tr 
                                  key={user.id} 
                                  className={`hover:bg-slate-850/20 transition ${user.status === 'suspended' ? 'bg-slate-950/20 opacity-80' : ''}`}
                                  id={`user-row-${user.id}`}
                                >
                                  {/* Avatar + name */}
                                  <td className="p-4 pl-6 truncate font-medium text-white max-w-[180px]">
                                    <div className="flex items-center gap-3">
                                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-[11px] uppercase ${
                                        user.role === 'admin' 
                                          ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20' 
                                          : 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                                      }`}>
                                        {getInitials(user.username)}
                                      </div>
                                      <div>
                                        <p className="font-semibold">{user.username}</p>
                                        <p className="text-[10px] text-slate-500 truncate max-w-[130px] font-mono">{user.location || "Earth"}</p>
                                      </div>
                                    </div>
                                  </td>

                                  {/* Email */}
                                  <td className="p-4 font-mono lowercase truncate text-slate-400 select-all max-w-[160px]">
                                    {user.email}
                                  </td>

                                  {/* Role selection toggle */}
                                  <td className="p-4">
                                    <div className="flex items-center">
                                      {user.id === authState.user?.id ? (
                                        <span className="text-[10px] font-mono bg-rose-500/10 text-rose-400 font-bold px-2 py-0.5 rounded-md uppercase border border-rose-500/20">
                                          ★ SYSTEM ROOT
                                        </span>
                                      ) : (
                                        <button
                                          onClick={() => handleToggleUserRole(user)}
                                          className={`flex items-center gap-1 text-[10px] font-mono font-bold px-2.5 py-1 rounded-lg border transition cursor-pointer ${
                                            user.role === "admin"
                                              ? "bg-rose-950/30 border-rose-500/30 text-rose-400 hover:bg-rose-500/10"
                                              : "bg-slate-950 border-slate-800 text-slate-450 hover:border-slate-750 hover:bg-slate-900"
                                          }`}
                                          id={`toggle-role-btn-${user.id}`}
                                          title="Toggle User Role"
                                        >
                                          {user.role === "admin" ? (
                                            <>
                                              <UserMinus className="w-3 h-3" />
                                              ADMIN
                                            </>
                                          ) : (
                                            <>
                                              <UserPlus className="w-3 h-3 text-slate-550" />
                                              CLIENT
                                            </>
                                          )}
                                        </button>
                                      )}
                                    </div>
                                  </td>

                                  {/* Status display */}
                                  <td className="p-4">
                                    {user.id === authState.user?.id ? (
                                      <span className="inline-flex items-center gap-1.5 text-[10px] text-emerald-400 px-2 py-0.5 roundedbg-emerald-500/10 font-bold uppercase">
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                                        active
                                      </span>
                                    ) : (
                                      <button
                                        onClick={() => handleToggleUserStatus(user)}
                                        className={`inline-flex items-center gap-1.5 text-[10px] font-bold uppercase px-2.5 py-1 rounded-lg border transition cursor-pointer ${
                                          user.status === "active"
                                            ? "bg-emerald-950/20 border-emerald-500/20 text-emerald-400 hover:bg-emerald-500/10"
                                            : "bg-amber-950/30 border-amber-500/30 text-amber-400 hover:bg-amber-500/10"
                                        }`}
                                        id={`toggle-status-btn-${user.id}`}
                                        title="Toggle Suspension State"
                                      >
                                        <span className={`w-1.5 h-1.5 rounded-full ${user.status === 'active' ? 'bg-emerald-400' : 'bg-amber-400'}`} />
                                        {user.status}
                                      </button>
                                    )}
                                  </td>

                                  {/* Scheme Details ID */}
                                  <td className="p-4 font-mono text-[10px] text-slate-500">
                                    <div className="truncate max-w-[120px]" title={user.id}>{user.id}</div>
                                    <div className="text-[9px] text-slate-550 mt-0.5" title={user.createdAt}>
                                      {new Date(user.createdAt).toLocaleDateString()}
                                    </div>
                                  </td>

                                  {/* Trash */}
                                  <td className="p-4 text-right pr-6">
                                    {user.id === authState.user?.id ? (
                                      <span className="text-[10px] font-mono text-slate-600 block pr-2">Protected Node</span>
                                    ) : (
                                      <button
                                        onClick={() => handleDeleteUser(user)}
                                        className="p-1.5 text-slate-500 hover:bg-rose-950/40 hover:text-rose-400 rounded-lg transition duration-200 cursor-pointer inline-flex items-center"
                                        id={`delete-user-btn-${user.id}`}
                                        title="Delete user permanently"
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </button>
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}

                {/* --- TAB C: CRYPTOGRAPHIC JWT DECODER INSIGHTS --- */}
                {activeTab === "jwt" && (
                  <motion.div
                    key="jwt-tab"
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.98 }}
                    transition={{ duration: 0.2 }}
                    className="grid grid-cols-1 lg:grid-cols-12 gap-6"
                    id="tab-jwt-content"
                  >
                    
                    {/* Left Column: Full Encrypted String */}
                    <div className="lg:col-span-5 bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-xl flex flex-col justify-between space-y-4">
                      <div>
                        <div className="flex items-center gap-2 text-indigo-400 mb-4">
                          <Lock className="w-5 h-5" />
                          <h3 className="text-md font-bold text-white">Signed JSON Web Token</h3>
                        </div>
                        <p className="text-xs text-slate-400 leading-relaxed mb-4">
                          This is the full base64urlString that was passed from the server backend. Notice the distinct three periods <span className="text-rose-400 font-bold">.</span> separating the structure.
                        </p>

                        {/* Token block with custom segment highlights */}
                        <div className="bg-slate-950 p-4 rounded-xl border border-slate-850 font-mono text-[11px] leading-relaxed break-all select-all h-60 overflow-y-auto" id="jwt-raw-string-box">
                          {(() => {
                            if (!authState.token) return "";
                            const parts = authState.token.split(".");
                            if (parts.length !== 3) return authState.token;
                            return (
                              <>
                                <span className="text-rose-450 hover:bg-rose-500/10 font-bold transition duration-200" title="JWT Header Section">{parts[0]}</span>
                                <span className="text-slate-200">.</span>
                                <span className="text-blue-450 hover:bg-blue-500/10 font-bold transition duration-200" title="JWT Payload Section">{parts[1]}</span>
                                <span className="text-slate-200">.</span>
                                <span className="text-emerald-450 hover:bg-emerald-500/10 font-bold transition duration-200" title="HMAC Cryptographic Signature">{parts[2]}</span>
                              </>
                            );
                          })()}
                        </div>
                      </div>

                      {/* Highlight Legends */}
                      <div className="grid grid-cols-3 gap-2 text-[10px] font-mono leading-tight bg-slate-950/60 p-2.5 rounded-xl border border-slate-850">
                        <div className="flex flex-col border-l-2 border-rose-500 pl-2">
                          <span className="text-rose-400">Header</span>
                          <span className="text-slate-500 text-[9px] mt-0.5">Algorithm</span>
                        </div>
                        <div className="flex flex-col border-l-2 border-blue-500 pl-2">
                          <span className="text-blue-400">Payload</span>
                          <span className="text-slate-500 text-[9px] mt-0.5">Session claims</span>
                        </div>
                        <div className="flex flex-col border-l-2 border-emerald-500 pl-2">
                          <span className="text-emerald-400">Signature</span>
                          <span className="text-slate-500 text-[9px] mt-0.5">HMAC-SHA256</span>
                        </div>
                      </div>
                    </div>

                    {/* Right Column: Interactive Decoded Segment Inspect */}
                    <div className="lg:col-span-7 space-y-6">
                      
                      {/* Segment A: Decoded Header info */}
                      <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-xl">
                        <div className="flex items-center gap-2 mb-3">
                          <div className="w-1.5 h-3 bg-rose-500 rounded-sm" />
                          <h4 className="text-xs font-mono font-bold text-rose-450 uppercase tracking-widest">JWT Header (Algorithm & Token Type)</h4>
                        </div>
                        <pre className="bg-slate-950 p-4 rounded-xl border border-slate-850 font-mono text-[11px] text-rose-300 overflow-x-auto select-all" id="jwt-decoded-header">
                          {JSON.stringify(jwtInfo.header, null, 2)}
                        </pre>
                      </div>

                      {/* Segment B: Decoded Payload claims */}
                      <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-xl relative">
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center gap-2">
                            <div className="w-1.5 h-3 bg-blue-500 rounded-sm" />
                            <h4 className="text-xs font-mono font-bold text-blue-450 uppercase tracking-widest">JWT Payload (Claims Data)</h4>
                          </div>
                          <span className="text-[9px] font-mono text-blue-400 uppercase tracking-wider bg-blue-500/10 px-2 py-0.5 rounded border border-blue-500/20">
                            Valid Session
                          </span>
                        </div>
                        <pre className="bg-slate-950 p-4 rounded-xl border border-slate-850 font-mono text-[11px] text-blue-300 overflow-x-auto select-all mb-4" id="jwt-decoded-payload">
                          {JSON.stringify(jwtInfo.payload, null, 2)}
                        </pre>
                        <p className="text-[11px] text-slate-400 leading-relaxed font-mono">
                          This structured packet is decoded securely in real-time. Notice how fields like <span className="text-blue-300 font-bold">id</span>, <span className="text-blue-300 font-bold">role</span>, and <span className="text-blue-200 font-bold">exp</span> are baked in to provide instant access clearances.
                        </p>
                      </div>

                    </div>
                  </motion.div>
                )}

              </AnimatePresence>

            </div>
          )}

        </main>
        
        {/* APP FOOTER */}
        <footer className="mt-12 pt-6 border-t border-slate-900 text-center flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 font-mono pb-4">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Secure JWT Full-Stack Framework</span>
          </div>
          <div>
            <span>Google AI Studio Build &copy; 2026</span>
          </div>
        </footer>

      </div>
    </div>
  );
}
