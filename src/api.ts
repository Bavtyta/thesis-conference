export class ApiError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function apiRequest(path: string, init?: RequestInit) {
  const headers = new Headers(init?.headers);
  headers.set("X-Conference-Request", "1");
  const response = await fetch(`/api${path}`, { ...init, headers });
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    const detail =
      typeof body === "object" && body !== null && "detail" in body
        ? body.detail
        : null;
    const invalidFields = Array.isArray(detail)
      ? detail.map((entry) => entry?.loc?.at(-1)).filter(Boolean)
      : [];
    throw new ApiError(
      typeof detail === "string"
        ? detail
        : invalidFields.length
          ? `Проверьте поля: ${invalidFields.join(", ")}`
          : `Ошибка API (${response.status})`,
      response.status,
    );
  }
  return response;
}

export async function apiJson<T>(path: string, init?: RequestInit): Promise<T> {
  return (await apiRequest(path, init)).json() as Promise<T>;
}

export function jsonBody(method: string, data: unknown): RequestInit {
  return {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  };
}

export type RegistrySection = {
  id: number;
  title: string;
  reports: {
    id: number;
    title: string;
    authors: string;
    affiliation: string;
    annotation: string;
  }[];
};
