export type UserRole = "admin" | "user";

export interface User {
  id: string;
  username: string;
  email: string;
  role: UserRole;
  createdAt: string;
  status: "active" | "suspended";
  bio?: string;
  location?: string;
}

export interface AuthState {
  token: string | null;
  user: User | null;
  loading: boolean;
}

export interface AuthResponse {
  token: string;
  user: User;
  message?: string;
}

export interface ErrorResponse {
  error: string;
}
