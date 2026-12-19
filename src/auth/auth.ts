export type UserRole = "participant" | "reviewer" | "admin";

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
};

type ParticipantRecord = {
  id: string;
  name: string;
  email: string;
  salt: string;
  passwordHash: string;
};

const USERS_KEY = "conference.demo-users.v1";
const SESSION_KEY = "conference.demo-session.v1";
const PBKDF2_ITERATIONS = 310_000;

function readParticipants(): ParticipantRecord[] {
  let serialized: string | null;
  try {
    serialized = localStorage.getItem(USERS_KEY);
  } catch {
    throw new Error(
      "Хранилище браузера недоступно. Разрешите сохранение данных для этого сайта.",
    );
  }
  try {
    const stored: unknown = JSON.parse(serialized ?? "[]");
    if (!Array.isArray(stored) || !stored.every(isParticipantRecord))
      throw new Error();
    return stored;
  } catch {
    throw new Error(
      "Демо-данные аккаунтов повреждены. Сбросьте их по инструкции в README.",
    );
  }
}

function isParticipantRecord(value: unknown): value is ParticipantRecord {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.id === "string" &&
    typeof record.name === "string" &&
    typeof record.email === "string" &&
    typeof record.salt === "string" &&
    typeof record.passwordHash === "string"
  );
}

function toBase64(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes));
}

function fromBase64(value: string): Uint8Array {
  return Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
}

async function hashPassword(
  password: string,
  salt: Uint8Array,
): Promise<string> {
  if (!globalThis.crypto?.subtle)
    throw new Error(
      "Для входа участника откройте сайт через localhost или HTTPS.",
    );
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt: new Uint8Array(salt),
      iterations: PBKDF2_ITERATIONS,
    },
    key,
    256,
  );
  return toBase64(new Uint8Array(bits));
}

function saveSession(user: AuthUser): AuthUser {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(user));
  } catch {
    throw new Error(
      "Не удалось сохранить демо-профиль. Разрешите хранилище браузера и повторите вход.",
    );
  }
  return user;
}

export function restoreSession(): AuthUser | null {
  try {
    const value: unknown = JSON.parse(
      sessionStorage.getItem(SESSION_KEY) ?? "null",
    );
    if (typeof value !== "object" || value === null) return null;
    const user = value as Partial<AuthUser>;
    if (
      typeof user.id !== "string" ||
      typeof user.name !== "string" ||
      typeof user.email !== "string" ||
      !["participant", "reviewer", "admin"].includes(user.role ?? "")
    )
      return null;
    return user as AuthUser;
  } catch {
    return null;
  }
}

export function clearSession(): void {
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    /* The in-memory profile is still cleared by AuthProvider. */
  }
}

export async function signIn(
  email: string,
  password: string,
): Promise<AuthUser> {
  const normalizedEmail = email.trim().toLocaleLowerCase("en");
  if (!normalizedEmail || !password) throw new Error("Укажите email и пароль.");
  if (normalizedEmail === "admin" && password === "admin") {
    return saveSession({
      id: "demo-admin",
      name: "Организатор",
      email: "admin",
      role: "admin",
    });
  }
  const demoReviewer = {
    reviewer: { id: "demo-reviewer", name: "Анна Смирнова" },
    reviewer2: { id: "demo-reviewer-2", name: "Дмитрий Волков" },
    reviewer3: { id: "demo-reviewer-3", name: "Елена Васильева" },
  }[normalizedEmail];
  if (demoReviewer && password === normalizedEmail) {
    return saveSession({
      id: demoReviewer.id,
      name: demoReviewer.name,
      email: normalizedEmail,
      role: "reviewer",
    });
  }

  const participant = readParticipants().find(
    (item) => item.email === normalizedEmail,
  );
  if (!participant) throw new Error("Проверьте email и пароль.");
  const candidate = await hashPassword(password, fromBase64(participant.salt));
  if (candidate !== participant.passwordHash)
    throw new Error("Проверьте email и пароль.");
  return saveSession({
    id: participant.id,
    name: participant.name,
    email: participant.email,
    role: "participant",
  });
}

export async function registerParticipant(
  name: string,
  email: string,
  password: string,
): Promise<AuthUser> {
  const normalizedEmail = email.trim().toLocaleLowerCase("en");
  if (!name.trim() || name.trim().length > 100)
    throw new Error("Укажите имя длиной до 100 символов.");
  if (
    normalizedEmail.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
  )
    throw new Error("Укажите корректный email.");
  if (password.length < 8 || password.length > 128)
    throw new Error("Пароль должен содержать от 8 до 128 символов.");
  // Serialize registration across tabs so hashing cannot overwrite a concurrent account.
  if (!globalThis.crypto?.subtle || !navigator.locks)
    throw new Error(
      "Для регистрации используйте современный браузер и адрес localhost или HTTPS.",
    );
  return navigator.locks.request("conference.demo-registration", async () => {
    const participants = readParticipants();
    if (
      participants.some((participant) => participant.email === normalizedEmail)
    ) {
      throw new Error("Аккаунт с таким email уже существует.");
    }

    const salt = crypto.getRandomValues(new Uint8Array(16));
    const record: ParticipantRecord = {
      id: crypto.randomUUID(),
      name: name.trim(),
      email: normalizedEmail,
      salt: toBase64(salt),
      passwordHash: await hashPassword(password, salt),
    };
    participants.push(record);
    try {
      localStorage.setItem(USERS_KEY, JSON.stringify(participants));
    } catch {
      throw new Error(
        "Не удалось сохранить аккаунт. Проверьте доступность и свободное место в хранилище браузера.",
      );
    }
    return saveSession({
      id: record.id,
      name: record.name,
      email: record.email,
      role: "participant",
    });
  });
}

export interface AuthService {
  signIn: typeof signIn;
  registerParticipant: typeof registerParticipant;
  restoreSession: typeof restoreSession;
  clearSession: typeof clearSession;
}

export const demoAuthService: AuthService = {
  signIn,
  registerParticipant,
  restoreSession,
  clearSession,
};
