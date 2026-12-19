import { DEMO_CONFIG } from "./demoConfig";
import { recordAutomaticMail } from "../admin/demoMailService";
import {
  indexSubmission,
  readOrganizerDecisions,
  reviewStatus,
} from "./demoSharedState";
import {
  deleteSubmissionFile,
  deleteSubmissionFileVersion,
  saveSubmissionFile,
} from "./fileStore";
import type {
  Submission,
  SubmissionDraft,
  SubmissionStatus,
  SubmissionsService,
} from "./model";

const KEY_PREFIX = "conference.demo-submissions.v1";
const TODAY = "2026-12-03T09:00:00.000Z";
const storageKey = (userId: string) => KEY_PREFIX + ":" + userId;

function isStatus(value: unknown): value is SubmissionStatus {
  return [
    "draft",
    "in_review",
    "submitted",
    "awaiting_decision",
    "revision_required",
    "accepted",
    "rejected",
  ].includes(String(value));
}

function isSubmission(value: unknown): value is Submission {
  if (typeof value !== "object" || value === null) return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === "string" &&
    typeof item.title === "string" &&
    typeof item.section === "string" &&
    typeof item.abstract === "string" &&
    Array.isArray(item.authors) &&
    item.authors.every(
      (author) =>
        typeof author === "object" &&
        author !== null &&
        typeof (author as Record<string, unknown>).name === "string" &&
        typeof (author as Record<string, unknown>).organization === "string",
    ) &&
    typeof item.contactEmail === "string" &&
    isStatus(item.status) &&
    (item.step === 1 || item.step === 2 || item.step === 3) &&
    typeof item.createdAt === "string" &&
    typeof item.updatedAt === "string" &&
    Array.isArray(item.versions) &&
    Array.isArray(item.events)
  );
}

function createDemoSubmissions(): Submission[] {
  return [
    {
      id: "demo-draft",
      title: "Цифровой помощник для планирования лабораторных работ",
      section: "Информатика",
      abstract:
        "Инструмент помогает планировать и распределять лабораторные работы.",
      authors: [{ name: "Иван Иванов", organization: "Название университета" }],
      contactEmail: "name@example.com",
      status: "draft",
      step: 3,
      createdAt: TODAY,
      updatedAt: TODAY,
      deadline: DEMO_CONFIG.submissionDeadline,
      versions: [],
      events: [{ date: TODAY, title: "Черновик создан" }],
    },
    {
      id: "demo-revision",
      number: "0067",
      title: "Применение машинного обучения для анализа качества воздуха",
      section: "Информатика",
      abstract:
        "Сравниваются модели машинного обучения для прогноза качества воздуха.",
      authors: [
        { name: "Мария Петрова", organization: "Название университета" },
      ],
      contactEmail: "maria@example.com",
      status: "revision_required",
      step: 3,
      createdAt: "2026-11-28T10:00:00.000Z",
      updatedAt: "2026-12-02T14:00:00.000Z",
      deadline: DEMO_CONFIG.submissionDeadline,
      versions: [
        {
          number: 1,
          fileName: "тезисы-v1.pdf",
          uploadedAt: "2026-11-28T10:00:00.000Z",
          changeDescription: "Первоначальная версия",
          comments: [
            "Уточните описание выборки и источники данных.",
            "Добавьте ограничения предложенного метода.",
          ],
        },
      ],
      events: [
        { date: "2026-11-28T10:00:00.000Z", title: "Заявка № 0067 подана" },
        { date: "2026-11-30T12:00:00.000Z", title: "Передана на проверку" },
        {
          date: "2026-12-02T14:00:00.000Z",
          title: "Требуются правки",
          detail:
            "Организатор ожидает обновлённую версию до " +
            DEMO_CONFIG.submissionDeadline +
            ".",
        },
      ],
    },
    {
      id: "demo-review",
      number: "0099",
      title: "Переработка пластика в строительные материалы",
      section: "Экология",
      abstract:
        "Исследуются композитные материалы на основе вторичного пластика.",
      authors: [{ name: "Ольга Орлова", organization: "Название института" }],
      contactEmail: "olga@example.com",
      status: "in_review",
      step: 3,
      createdAt: "2026-12-01T10:00:00.000Z",
      updatedAt: "2026-12-02T09:30:00.000Z",
      versions: [
        {
          number: 1,
          fileName: "переработка-пластика.docx",
          uploadedAt: "2026-12-01T10:00:00.000Z",
          changeDescription: "Первоначальная версия",
          comments: [],
        },
      ],
      events: [
        { date: "2026-12-01T10:00:00.000Z", title: "Заявка № 0099 подана" },
        { date: "2026-12-02T09:30:00.000Z", title: "Передана на проверку" },
      ],
    },
    {
      id: "demo-accepted",
      number: "0224",
      title: "Умное расписание занятий на основе пожеланий студентов",
      section: "Информатика",
      abstract:
        "Модель учитывает пожелания студентов и ограничения преподавателей.",
      authors: [
        { name: "Пётр Кузнецов", organization: "Название университета" },
      ],
      contactEmail: "petr@example.com",
      status: "accepted",
      step: 3,
      createdAt: "2026-11-18T10:00:00.000Z",
      updatedAt: "2026-12-01T16:00:00.000Z",
      versions: [
        {
          number: 1,
          fileName: "расписание.pdf",
          uploadedAt: "2026-11-18T10:00:00.000Z",
          changeDescription: "Первоначальная версия",
          comments: [],
        },
      ],
      events: [
        { date: "2026-11-18T10:00:00.000Z", title: "Заявка № 0224 подана" },
        { date: "2026-12-01T16:00:00.000Z", title: "Доклад принят" },
      ],
    },
  ];
}

function read(userId: string): Submission[] {
  try {
    const raw = localStorage.getItem(storageKey(userId));
    if (raw === null) {
      const seeded = createDemoSubmissions();
      write(userId, seeded);
      return applyOrganizerDecisions(seeded);
    }
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value) || !value.every(isSubmission))
      throw new Error("invalid");
    return applyOrganizerDecisions(value);
  } catch {
    throw new Error(
      "Не удалось прочитать демо-заявки. Очистите локальные данные конференции и обновите страницу.",
    );
  }
}

function applyOrganizerDecisions(items: Submission[]): Submission[] {
  const decisions = readOrganizerDecisions();
  return items.map((item) => {
    const decision = decisions[item.id];
    const latestVersion = item.versions.at(-1);
    if (!decision || decision.version !== latestVersion?.number)
      return { ...item, status: reviewStatus(item) };
    return {
      ...item,
      status: decision.status,
      updatedAt: decision.decidedAt,
      deadline: decision.correctionDeadline ?? item.deadline,
      organizerDecision: {
        status: decision.status,
        version: decision.version,
        comment: decision.comment,
        correctionDeadline: decision.correctionDeadline,
        decidedAt: decision.decidedAt,
      },
      versions: item.versions.map((version) =>
        version.number === decision.version &&
        decision.status === "revision_required"
          ? {
              ...version,
              comments: [
                ...version.comments.filter(
                  (comment) => comment !== decision.comment,
                ),
                decision.comment,
              ],
            }
          : version,
      ),
      events: [
        ...item.events.filter(
          (event) =>
            !(
              event.date === decision.decidedAt &&
              event.detail === decision.comment
            ),
        ),
        {
          date: decision.decidedAt,
          title:
            decision.status === "accepted"
              ? "Доклад принят"
              : decision.status === "rejected"
                ? "Доклад отклонён"
                : "Возвращено на доработку",
          detail: decision.comment,
        },
      ],
    };
  });
}

function write(userId: string, items: Submission[]) {
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify(items));
  } catch {
    throw new Error(
      "Не удалось сохранить данные заявки в этом браузере. Освободите место и повторите.",
    );
  }
}

const latestNumber = (items: Submission[]) =>
  items.reduce(
    (largest, item) => Math.max(largest, Number(item.number) || 0),
    0,
  );

export const demoSubmissionsService: SubmissionsService = {
  async list(userId) {
    return read(userId).sort(
      (a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt),
    );
  },

  async get(userId, id) {
    return read(userId).find((item) => item.id === id);
  },

  async saveDraft(userId, draft: SubmissionDraft) {
    const items = read(userId);
    const previous = items.find((item) => item.id === draft.id);
    if (previous && previous.status !== "draft")
      throw new Error("Редактировать можно только черновик.");
    if (draft.draftFile)
      await saveSubmissionFile(userId, draft.id, 0, draft.draftFile);
    const now = new Date().toISOString();
    const next: Submission = {
      id: draft.id,
      title: draft.title.trim(),
      section: draft.section,
      abstract: draft.abstract.trim(),
      authors: draft.authors.map((author) => ({ ...author })),
      contactEmail: draft.contactEmail.trim(),
      status: "draft",
      step: draft.step,
      createdAt: previous?.createdAt ?? now,
      updatedAt: now,
      deadline: previous?.deadline ?? DEMO_CONFIG.submissionDeadline,
      draftFileName: draft.draftFile?.name ?? previous?.draftFileName,
      versions: previous?.versions ?? [],
      events: previous?.events ?? [{ date: now, title: "Черновик создан" }],
    };
    write(
      userId,
      previous
        ? items.map((item) => (item.id === draft.id ? next : item))
        : [next, ...items],
    );
    return next;
  },

  async submit(userId, draft, file) {
    if (!DEMO_CONFIG.submissionOpen) throw new Error("Приём заявок закрыт.");
    const items = read(userId);
    const previous = items.find((item) => item.id === draft.id);
    if (previous && previous.status !== "draft")
      throw new Error("Эта заявка уже отправлена.");
    const now = new Date().toISOString();
    const number =
      previous?.number ?? String(latestNumber(items) + 1).padStart(4, "0");
    const versionNumber = (previous?.versions.length ?? 0) + 1;
    const next: Submission = {
      id: draft.id,
      number,
      title: draft.title.trim(),
      section: draft.section,
      abstract: draft.abstract.trim(),
      authors: draft.authors.map((author) => ({ ...author })),
      contactEmail: draft.contactEmail.trim(),
      status: "submitted",
      step: 3,
      createdAt: previous?.createdAt ?? now,
      updatedAt: now,
      deadline: previous?.deadline,
      versions: [
        ...(previous?.versions ?? []),
        {
          number: versionNumber,
          fileName: file.name,
          uploadedAt: now,
          changeDescription: "Первоначальная версия",
          comments: [],
        },
      ],
      events: [
        ...(previous?.events ?? []),
        { date: now, title: "Заявка № " + number + " подана" },
      ],
    };
    await saveSubmissionFile(userId, draft.id, versionNumber, file);
    try {
      write(
        userId,
        previous
          ? items.map((item) => (item.id === draft.id ? next : item))
          : [next, ...items],
      );
    } catch (error) {
      await deleteSubmissionFileVersion(userId, draft.id, versionNumber);
      throw error;
    }
    indexSubmission(userId, next);
    recordAutomaticMail(
      "Ваша заявка № " + next.number + " получена",
      next.title,
      next.contactEmail,
    );
    return next;
  },

  async deleteDraft(userId, id) {
    const items = read(userId);
    const target = items.find((item) => item.id === id);
    if (!target || target.status !== "draft")
      throw new Error("Удалить можно только черновик.");
    await deleteSubmissionFile(userId, id);
    write(
      userId,
      items.filter((item) => item.id !== id),
    );
  },

  async addVersion(userId, id, correction) {
    const items = read(userId);
    const previous = items.find((item) => item.id === id);
    if (!previous || previous.status !== "revision_required")
      throw new Error("Новая версия доступна только после запроса правок.");
    const versionNumber = previous.versions.length + 1;
    const now = new Date().toISOString();
    const next: Submission = {
      ...previous,
      organizerDecision: undefined,
      status: "submitted",
      updatedAt: now,
      versions: [
        ...previous.versions,
        {
          number: versionNumber,
          fileName: correction.file.name,
          uploadedAt: now,
          changeDescription: correction.changeDescription.trim(),
          comments: [],
        },
      ],
      events: [
        ...previous.events,
        {
          date: now,
          title: "Версия v" + versionNumber + " отправлена",
          detail: correction.changeDescription.trim(),
        },
      ],
    };
    await saveSubmissionFile(userId, id, versionNumber, correction.file);
    try {
      write(
        userId,
        items.map((item) => (item.id === id ? next : item)),
      );
    } catch (error) {
      await deleteSubmissionFileVersion(userId, id, versionNumber);
      throw error;
    }
    indexSubmission(userId, next);
    recordAutomaticMail(
      "Загружена версия v" + versionNumber,
      correction.changeDescription,
      next.contactEmail,
    );
    return next;
  },
};

export function formatDate(value: string) {
  return new Date(value).toLocaleString("ru-RU", {
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function statusLabel(status: SubmissionStatus) {
  return {
    draft: "Черновик",
    submitted: "Подана",
    awaiting_decision: "Ожидает решения",
    in_review: "На проверке",
    revision_required: "Требуются правки",
    accepted: "Принята",
    rejected: "Отклонена",
  }[status];
}
