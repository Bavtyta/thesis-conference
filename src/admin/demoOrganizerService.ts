import {
  indexSubmission,
  readOrganizerDecisions,
  readSubmissionIndex,
  readSharedReviewReceipts,
  reviewStatus,
  replaceSharedReviewerAssignments,
  writeOrganizerDecision,
  writePublicRegistry,
  type OrganizerDecision,
  type PublicReport,
} from "../submissions/demoSharedState";
import type { Submission, SubmissionStatus } from "../submissions/model";
import { recordAutomaticMail } from "./demoMailService";
import type {
  DecisionInput,
  OrganizerReview,
  OrganizerService,
  OrganizerSubmission,
  ReviewerDirectoryItem,
} from "./model";

const DATA_KEY = "conference.demo-organizer.v1";
const DIRECTORY: ReviewerDirectoryItem[] = [
  {
    id: "demo-reviewer",
    name: "Анна Смирнова",
    sections: ["Информатика", "Инженерия"],
  },
  {
    id: "demo-reviewer-2",
    name: "Дмитрий Волков",
    sections: ["Экология", "Инженерия"],
  },
  {
    id: "demo-reviewer-3",
    name: "Елена Васильева",
    sections: ["Экономика", "Информатика"],
  },
];

const assignment = (reviewerId: string, version: number, dueAt: string) => {
  const reviewer = DIRECTORY.find((item) => item.id === reviewerId)!;
  return {
    reviewerId,
    reviewerName: reviewer.name,
    expertise: reviewer.sections,
    version,
    dueAt,
  };
};

function initialSubmissions(): OrganizerSubmission[] {
  const reviewerDecision: OrganizerReview = {
    reviewerId: "demo-reviewer",
    reviewerName: "Анна Смирнова",
    version: 1,
    recommendation: "revise",
    comments:
      "Уточните описание выборки и источники данных. Добавьте ограничения метода.",
    submittedAt: "2026-12-02T12:00:00.000Z",
  };
  return [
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
      ownerId: "demo-participant",
      ownerName: "Ольга Орлова",
      reviewers: [assignment("demo-reviewer-2", 1, "2026-12-06T20:00:00.000Z")],
      reviews: [
        {
          reviewerId: "demo-reviewer-2",
          reviewerName: "Дмитрий Волков",
          version: 1,
          recommendation: "accept",
          comments:
            "Методика описана ясно. Результаты соответствуют цели исследования.",
          submittedAt: "2026-12-03T08:30:00.000Z",
        },
      ],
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
      deadline: "10 декабря 2026",
      versions: [
        {
          number: 1,
          fileName: "тезисы-v1.pdf",
          uploadedAt: "2026-11-28T10:00:00.000Z",
          changeDescription: "Первоначальная версия",
          comments: [reviewerDecision.comments],
        },
      ],
      events: [
        { date: "2026-11-28T10:00:00.000Z", title: "Заявка № 0067 подана" },
        {
          date: "2026-12-02T14:00:00.000Z",
          title: "Требуются правки",
          detail: "Срок исправлений — 10 декабря 2026.",
        },
      ],
      ownerId: "demo-participant",
      ownerName: "Мария Петрова",
      reviewers: [
        assignment("demo-reviewer", 1, "2026-12-03T20:00:00.000Z"),
        assignment("demo-reviewer-3", 1, "2026-12-04T20:00:00.000Z"),
      ],
      reviews: [reviewerDecision],
    },
    {
      id: "demo-accepted",
      number: "0224",
      title: "Умное расписание занятий на основе пожеланий студентов",
      section: "Информатика",
      abstract:
        "Предложен подход к составлению учебного расписания с учётом пожеланий студентов и ограничений преподавателей.",
      authors: [{ name: "Иван Иванов", organization: "Название университета" }],
      contactEmail: "ivan@example.com",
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
      events: [{ date: "2026-12-01T16:00:00.000Z", title: "Доклад принят" }],
      ownerId: "demo-participant",
      ownerName: "Иван Иванов",
      reviewers: [assignment("demo-reviewer", 1, "2026-11-30T20:00:00.000Z")],
      reviews: [
        {
          reviewerId: "demo-reviewer",
          reviewerName: "Анна Смирнова",
          version: 1,
          recommendation: "accept",
          comments:
            "Работа соответствует тематике секции и требованиям конференции.",
          submittedAt: "2026-11-29T12:00:00.000Z",
        },
      ],
    },
    {
      id: "demo-rejected",
      number: "0188",
      title: "Оценка городской мобильности на основе открытых данных",
      section: "Экономика",
      abstract:
        "Сопоставляются открытые данные о транспортной доступности районов города.",
      authors: [
        { name: "Сергей Волков", organization: "Название университета" },
      ],
      contactEmail: "sergey@example.com",
      status: "rejected",
      step: 3,
      createdAt: "2026-11-20T10:00:00.000Z",
      updatedAt: "2026-12-01T15:00:00.000Z",
      versions: [
        {
          number: 1,
          fileName: "городская-мобильность.pdf",
          uploadedAt: "2026-11-20T10:00:00.000Z",
          changeDescription: "Первоначальная версия",
          comments: [],
        },
      ],
      events: [{ date: "2026-12-01T15:00:00.000Z", title: "Заявка отклонена" }],
      ownerId: "demo-participant",
      ownerName: "Сергей Волков",
      reviewers: [assignment("demo-reviewer-3", 1, "2026-11-30T20:00:00.000Z")],
      reviews: [
        {
          reviewerId: "demo-reviewer-3",
          reviewerName: "Елена Васильева",
          version: 1,
          recommendation: "reject",
          comments:
            "Недостаточно описаны источники данных и способ проверки выводов.",
          submittedAt: "2026-11-30T12:00:00.000Z",
        },
      ],
    },
  ];
}

function readStored(): OrganizerSubmission[] {
  const raw = localStorage.getItem(DATA_KEY);
  if (raw === null) {
    const seeded = initialSubmissions();
    writeStored(seeded);
    return seeded;
  }
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) throw new Error("invalid");
    return value as OrganizerSubmission[];
  } catch {
    throw new Error("Не удалось прочитать демо-данные организатора.");
  }
}

function writeStored(items: OrganizerSubmission[]) {
  try {
    localStorage.setItem(DATA_KEY, JSON.stringify(items));
  } catch {
    throw new Error("Не удалось сохранить данные организатора в браузере.");
  }
}

function mergeIndexed(items: OrganizerSubmission[]) {
  const merged = [...items];
  for (const entry of readSubmissionIndex()) {
    const owner = getParticipantName(entry.ownerId);
    const existingIndex = merged.findIndex(
      (item) => item.id === entry.submission.id,
    );
    const existing = existingIndex >= 0 ? merged[existingIndex] : undefined;
    const indexedVersion = entry.submission.versions.at(-1)?.number ?? 0;
    const storedVersion = existing?.versions.at(-1)?.number ?? 0;
    const isNewer =
      !existing ||
      indexedVersion > storedVersion ||
      (existing.ownerId === entry.ownerId &&
        Date.parse(entry.submission.updatedAt) >
          Date.parse(existing.updatedAt));
    if (!isNewer) continue;
    const mergedEntry: OrganizerSubmission = {
      ...(existing ?? ({} as OrganizerSubmission)),
      ...entry.submission,
      ownerId: entry.ownerId,
      ownerName: owner || entry.submission.authors[0]?.name || "Участник",
      reviewers: existing?.reviewers ?? [],
      reviews: existing?.reviews ?? [],
      organizerDecision:
        existing?.organizerDecision?.version === indexedVersion
          ? existing.organizerDecision
          : undefined,
    };
    if (existingIndex < 0) merged.push(mergedEntry);
    else merged[existingIndex] = mergedEntry;
  }
  const receipts = readSharedReviewReceipts();
  const withReviews = merged.map((item) => ({
    ...item,
    reviews: [
      ...item.reviews,
      ...receipts
        .filter((receipt) => receipt.submissionId === item.id)
        .filter(
          (receipt) =>
            !item.reviews.some(
              (review) =>
                review.reviewerId === receipt.reviewerId &&
                review.version === receipt.version,
            ),
        )
        .map((receipt) => ({
          reviewerId: receipt.reviewerId,
          reviewerName:
            DIRECTORY.find((reviewer) => reviewer.id === receipt.reviewerId)
              ?.name ?? "Рецензент",
          version: receipt.version,
          recommendation: receipt.recommendation,
          comments: receipt.comments,
          submittedAt: receipt.submittedAt,
        })),
    ],
  }));
  const decisions = readOrganizerDecisions();
  return withReviews.map((item) => ({
    ...item,
    status: reviewStatus(item),
    ...(decisions[item.id]?.version === item.versions.at(-1)?.number
      ? { organizerDecision: decisions[item.id] }
      : {}),
  }));
}

function getParticipantName(ownerId: string) {
  try {
    const value: unknown = JSON.parse(
      localStorage.getItem("conference.demo-users.v1") ?? "[]",
    );
    if (!Array.isArray(value)) return "";
    const user = value.find(
      (entry) =>
        typeof entry === "object" &&
        entry !== null &&
        (entry as Record<string, unknown>).id === ownerId,
    ) as Record<string, unknown> | undefined;
    return typeof user?.name === "string" ? user.name : "";
  } catch {
    return "";
  }
}

function withPublicRegistry(items: OrganizerSubmission[]) {
  const reports: PublicReport[] = items
    .filter((item) => item.status === "accepted")
    .map((item) => ({
      id: 3000 + (Number(item.number) || 0),
      submissionId: item.id,
      section: item.section as PublicReport["section"],
      title: item.title,
      authors: item.authors.map((author) => author.name).join(", "),
      affiliation: item.authors.map((author) => author.organization).join(", "),
      abstract: item.abstract,
    }));
  writePublicRegistry(
    reports,
    items.filter((item) => item.organizerDecision).map((item) => item.id),
  );
}

function currentItems() {
  const items = mergeIndexed(readStored());
  withPublicRegistry(items);
  return items;
}

function writeAll(items: OrganizerSubmission[]) {
  writeStored(items);
  withPublicRegistry(mergeIndexed(items));
}

function requireCurrentVersion(item: OrganizerSubmission, version: number) {
  if (item.versions.at(-1)?.number !== version)
    throw new Error("Действие доступно только для текущей версии заявки.");
}

function isFinal(status: SubmissionStatus) {
  return status === "accepted" || status === "rejected";
}

export const demoOrganizerService: OrganizerService = {
  async list() {
    return currentItems().sort(
      (a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt),
    );
  },

  async get(id) {
    return currentItems().find((item) => item.id === id);
  },

  async reviewers() {
    return DIRECTORY;
  },

  async assignReviewers(id, version, reviewerIds, dueAt) {
    const items = currentItems();
    const item = items.find((entry) => entry.id === id);
    if (!item) throw new Error("Заявка не найдена.");
    if (
      !["submitted", "in_review", "awaiting_decision"].includes(item.status) ||
      isFinal(item.status)
    )
      throw new Error("Назначения можно менять только во время проверки.");
    requireCurrentVersion(item, version);
    const reviewers = DIRECTORY.filter((reviewer) =>
      reviewerIds.includes(reviewer.id),
    ).map((reviewer) => ({
      reviewerId: reviewer.id,
      reviewerName: reviewer.name,
      expertise: reviewer.sections,
      version,
      dueAt,
    }));
    const now = new Date().toISOString();
    const next = {
      ...item,
      status: (reviewers.length
        ? "in_review"
        : "submitted") as SubmissionStatus,
      updatedAt: now,
      reviewers: [
        ...item.reviewers.filter((entry) => entry.version !== version),
        ...reviewers,
      ],
      events: [
        ...item.events,
        {
          date: now,
          title: "Назначены рецензенты",
          detail:
            reviewers.map((entry) => entry.reviewerName).join(", ") ||
            "Назначения сняты",
        },
      ],
    };
    writeAll(items.map((entry) => (entry.id === id ? next : entry)));
    replaceSharedReviewerAssignments(
      id,
      version,
      reviewers.map((reviewer) => ({
        id: `${id}-v${version}-${reviewer.reviewerId}`,
        submissionId: id,
        number: item.number ?? item.id,
        title: item.title,
        section: item.section,
        abstract: item.abstract,
        version,
        fileName: item.versions.at(-1)?.fileName ?? "Файл не указан",
        uploadedAt: item.versions.at(-1)?.uploadedAt ?? item.updatedAt,
        changeDescription: item.versions.at(-1)?.changeDescription ?? "",
        dueAt,
        reviewerId: reviewer.reviewerId,
      })),
    );
    return next;
  },

  async decide(id, input: DecisionInput) {
    const items = currentItems();
    const item = items.find((entry) => entry.id === id);
    if (!item) throw new Error("Заявка не найдена.");
    if (item.status !== "in_review" && item.status !== "awaiting_decision")
      throw new Error(
        "Итоговое решение доступно только по заявке на проверке.",
      );
    requireCurrentVersion(item, input.version);
    if (!input.comment.trim())
      throw new Error("Добавьте комментарий для автора.");
    if (input.status === "revision_required" && !input.correctionDeadline)
      throw new Error("Укажите срок исправлений.");

    const now = new Date().toISOString();
    const decision: OrganizerDecision = {
      submissionId: item.id,
      version: input.version,
      status: input.status,
      comment: input.comment.trim(),
      correctionDeadline: input.correctionDeadline,
      decidedAt: now,
    };
    const statusText = {
      accepted: "Доклад принят",
      revision_required: "Возвращено на доработку",
      rejected: "Доклад отклонён",
    }[input.status];
    const versions = item.versions.map((version) =>
      version.number === input.version && input.status === "revision_required"
        ? {
            ...version,
            comments: [
              ...version.comments.filter(
                (comment) => comment !== input.comment.trim(),
              ),
              input.comment.trim(),
            ],
          }
        : version,
    );
    const next: OrganizerSubmission = {
      ...item,
      status: input.status,
      updatedAt: now,
      deadline:
        input.status === "revision_required"
          ? input.correctionDeadline
          : item.deadline,
      organizerDecision: decision,
      versions,
      events: [
        ...item.events,
        {
          date: now,
          title: statusText + " по версии v" + input.version,
          detail: input.comment.trim(),
        },
      ],
    };
    writeAll(items.map((entry) => (entry.id === id ? next : entry)));
    writeOrganizerDecision(decision);
    recordAutomaticMail(statusText, input.comment.trim(), item.contactEmail);
    if (item.ownerId !== "demo-participant")
      indexSubmission(item.ownerId, next as Submission);
    return next;
  },
};
