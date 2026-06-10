import express, { Request, Response, NextFunction } from "express";
import path from "path";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";

dotenv.config();

const app = express();
app.use(express.json());

const PORT = 3000;
const JWT_SECRET = process.env.JWT_SECRET || "super-secure-default-jwt-secret-key-1337";

// In-Memory Database Structure
interface ServerUser {
  id: string;
  username: string;
  email: string;
  passwordHash: string;
  role: "admin" | "user";
  createdAt: string;
  status: "active" | "suspended";
  bio?: string;
  location?: string;
}

// Pre-seeded database with default admin and client for instant evaluation
const usersDb: ServerUser[] = [
  {
    id: "user-default-admin",
    username: "System Admin",
    email: "admin@example.com",
    // bcrypt hash for "adminpassword"
    passwordHash: bcrypt.hashSync("adminpassword", 10),
    role: "admin",
    createdAt: new Date("2026-01-15T12:00:00.000Z").toISOString(),
    status: "active",
    bio: "Head Administrator of the system. Managing tenant identities, permissions, and metrics.",
    location: "Global Command",
  },
  {
    id: "user-default-client",
    username: "Alex Rivera",
    email: "user@example.com",
    // bcrypt hash for "userpassword"
    passwordHash: bcrypt.hashSync("userpassword", 10),
    role: "user",
    createdAt: new Date("2026-02-28T09:30:00.000Z").toISOString(),
    status: "active",
    bio: "Principal UX engineer. Designing minimalist modern experiences and high-end interactive boards.",
    location: "San Francisco, CA",
  },
];

// Extend Express Request interface to include authenticated user
export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    role: "admin" | "user";
  };
}

// Authentication Middleware
function authenticateToken(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];

  if (!token) {
    res.status(401).json({ error: "Access token is missing" });
    return;
  }

  jwt.verify(token, JWT_SECRET, (err, decoded) => {
    if (err) {
      res.status(403).json({ error: "Invalid or expired token" });
      return;
    }
    
    req.user = decoded as AuthenticatedRequest["user"];
    next();
  });
}

// Admin-only Access Middleware
function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.user || req.user.role !== "admin") {
    res.status(403).json({ error: "Admin privilege required" });
    return;
  }
  next();
}

// Helper to remove sensitive fields
function sanitizeUser(user: ServerUser) {
  const { passwordHash, ...safeUser } = user;
  return safeUser;
}

// ==================== AUTH ENTRIES ====================

// SIGNUP
app.post("/api/auth/signup", (req: Request, res: Response) => {
  const { username, email, password, role } = req.body;

  if (!username || !email || !password) {
    res.status(400).json({ error: "All fields (username, email, password) are required" });
    return;
  }

  const emailLower = email.toLowerCase().trim();
  const existingUser = usersDb.find(u => u.email.toLowerCase() === emailLower);
  if (existingUser) {
    res.status(400).json({ error: "Email already registered" });
    return;
  }

  const determinedRole = role === "admin" ? "admin" : "user";
  const hashedPassword = bcrypt.hashSync(password, 10);

  const newUser: ServerUser = {
    id: `user-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    username: username.trim(),
    email: emailLower,
    passwordHash: hashedPassword,
    role: determinedRole,
    createdAt: new Date().toISOString(),
    status: "active",
    bio: `Welcome, ${username}! Complete your bio to share more about yourself.`,
    location: "Earth",
  };

  usersDb.push(newUser);

  // Sign Token
  const tokenPayload = { id: newUser.id, email: newUser.email, role: newUser.role };
  const token = jwt.sign(tokenPayload, JWT_SECRET, { expiresIn: "24h" });

  res.status(201).json({
    token,
    user: sanitizeUser(newUser),
    message: "Registration successful",
  });
});

// LOGIN
app.post("/api/auth/login", (req: Request, res: Response) => {
  const { email, password } = req.body;

  if (!email || !password) {
    res.status(400).json({ error: "Email and password are required" });
    return;
  }

  const emailLower = email.toLowerCase().trim();
  const user = usersDb.find(u => u.email.toLowerCase() === emailLower);

  if (!user) {
    res.status(401).json({ error: "Incorrect email/password configuration" });
    return;
  }

  if (user.status === "suspended") {
    res.status(403).json({ error: "This user path is currently suspended. Please contact administration." });
    return;
  }

  const isPasswordCorrect = bcrypt.compareSync(password, user.passwordHash);
  if (!isPasswordCorrect) {
    res.status(401).json({ error: "Incorrect email/password configuration" });
    return;
  }

  // Sign Token
  const tokenPayload = { id: user.id, email: user.email, role: user.role };
  const token = jwt.sign(tokenPayload, JWT_SECRET, { expiresIn: "24h" });

  res.json({
    token,
    user: sanitizeUser(user),
    message: "Access granted",
  });
});

// VERIFY CURRENT USER (ME)
app.get("/api/auth/me", authenticateToken as any, (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    res.status(404).json({ error: "Session target mismatch" });
    return;
  }

  const user = usersDb.find(u => u.id === req.user?.id);
  if (!user) {
    res.status(404).json({ error: "User record does not exist" });
    return;
  }

  res.json({ user: sanitizeUser(user) });
});

// UPDATE PROFILE (BIO & LOCATION)
app.put("/api/profile", authenticateToken as any, (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const userIndex = usersDb.findIndex(u => u.id === req.user?.id);
  if (userIndex === -1) {
    res.status(404).json({ error: "User record not found" });
    return;
  }

  const { bio, location, username } = req.body;

  if (username && username.trim().length > 0) {
    usersDb[userIndex].username = username.trim();
  }
  if (bio !== undefined) {
    usersDb[userIndex].bio = bio;
  }
  if (location !== undefined) {
    usersDb[userIndex].location = location;
  }

  res.json({
    user: sanitizeUser(usersDb[userIndex]),
    message: "Profile updated successfully"
  });
});


// ==================== ADMIN ACTIONS ====================

// GET ALL USERS (Admin exclusive)
app.get("/api/users", authenticateToken as any, requireAdmin as any, (req: AuthenticatedRequest, res: Response) => {
  const sanitizedUsers = usersDb.map(sanitizeUser);
  res.json({ users: sanitizedUsers });
});

// UPDATE USER ROLE (Admin exclusive)
app.patch("/api/users/:id/role", authenticateToken as any, requireAdmin as any, (req: AuthenticatedRequest, res: Response) => {
  const targetId = req.params.id;
  const { role } = req.body;

  if (role !== "admin" && role !== "user") {
    res.status(400).json({ error: "Invalid role selected" });
    return;
  }

  const user = usersDb.find(u => u.id === targetId);
  if (!user) {
    res.status(404).json({ error: "Target user not found" });
    return;
  }

  // Prevent self-demotion to preserve admin accessibility
  if (req.user?.id === targetId && role !== "admin") {
    res.status(400).json({ error: "Self-demotion is restricted to avoid lockouts" });
    return;
  }

  user.role = role;
  res.json({ user: sanitizeUser(user), message: `Role updated to ${role}` });
});

// UPDATE USER STATUS (Admin exclusive)
app.patch("/api/users/:id/status", authenticateToken as any, requireAdmin as any, (req: AuthenticatedRequest, res: Response) => {
  const targetId = req.params.id;
  const { status } = req.body;

  if (status !== "active" && status !== "suspended") {
    res.status(400).json({ error: "Invalid status value" });
    return;
  }

  const user = usersDb.find(u => u.id === targetId);
  if (!user) {
    res.status(404).json({ error: "Target user not found" });
    return;
  }

  // Prevent self-suspension
  if (req.user?.id === targetId && status === "suspended") {
    res.status(400).json({ error: "Self-suspension is locked out to protect accessibility" });
    return;
  }

  user.status = status;
  res.json({ user: sanitizeUser(user), message: `Status updated to ${status}` });
});

// DELETE USER (Admin exclusive)
app.delete("/api/users/:id", authenticateToken as any, requireAdmin as any, (req: AuthenticatedRequest, res: Response) => {
  const targetId = req.params.id;
  const targetIndex = usersDb.findIndex(u => u.id === targetId);

  if (targetIndex === -1) {
    res.status(404).json({ error: "Target user not found" });
    return;
  }

  // Prevent self-deletion
  if (req.user?.id === targetId) {
    res.status(400).json({ error: "Self-deletion is restricted to avoid lockouts" });
    return;
  }

  usersDb.splice(targetIndex, 1);
  res.json({ message: "User deleted successfully", deletedId: targetId });
});


// ==================== FRONTEND RENDERING ====================

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // Serve static frontend files
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[JWT Server] Ready on http://localhost:${PORT}`);
  });
}

startServer();
