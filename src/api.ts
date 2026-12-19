export async function apiJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api${path}`, init);
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    const detail =
      typeof body === "object" && body !== null && "detail" in body
        ? body.detail
        : null;
    throw new Error(
      typeof detail === "string" ? detail : `Ошибка API (${response.status})`,
    );
  }
  return response.json() as Promise<T>;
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
