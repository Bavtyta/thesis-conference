import type { UserRole } from "./auth";
export const rolePages: Record<UserRole, { path: string; title: string }> = {
  participant: { path: "/participant", title: "Мои заявки" },
  reviewer: { path: "/reviewer", title: "Работы на проверке" },
  admin: { path: "/admin", title: "Заявки" },
};
