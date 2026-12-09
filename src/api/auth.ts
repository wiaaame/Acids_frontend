import axios from "axios";
import {
  clearAuthToken,
  getAuthToken,
  setAuthToken,
} from "../modules/authToken";

// Авторизация и деавторизация выполняются ТОЛЬКО через axios:
// без кодогенерации и без redux-thunk, состояние в Redux кладём вручную.
const authClient = axios.create({
  baseURL: "/",
  withCredentials: true,
  timeout: 5000,
});

export interface AuthUser {
  id?: number;
  username: string;
  email?: string;
}

interface LoginResponse {
  access_token?: string;
  token_type?: string;
  expires_in?: number;
  current_user?: AuthUser;
  message?: string;
}

const authHeaders = (): Record<string, string> => {
  const token = getAuthToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
};

export const authApi = {
  // POST /api/users/login → JWT + профиль
  async login(credentials: {
    username: string;
    password: string;
  }): Promise<AuthUser> {
    const { data } = await authClient.post<LoginResponse>(
      "/api/users/login",
      credentials
    );

    if (!data.access_token) {
      throw new Error("NO_TOKEN");
    }

    setAuthToken(data.access_token);
    return data.current_user ?? { username: credentials.username };
  },

  // POST /api/users/logout — отзыв JWT (blacklist в Redis)
  async logout(): Promise<void> {
    try {
      await authClient.post("/api/users/logout", null, {
        headers: authHeaders(),
      });
    } finally {
      clearAuthToken();
    }
  },
};
