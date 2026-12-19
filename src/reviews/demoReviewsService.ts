import type { ReviewAssignment, ReviewsService, ReviewRecord } from "./model";
import { recordAutomaticMail } from "../admin/demoMailService";
import {
  readSharedReviewerAssignments,
  readSharedReviewReceipts,
  writeSharedReviewReceipt,
} from "../submissions/demoSharedState";

const KEY_PREFIX = "conference.demo-reviews.v1";
const createdAt = "2026-12-01T10:00:00.000Z";
const keyFor = (reviewerId: string) => `${KEY_PREFIX}:${reviewerId}`;

function demoAssignments(): ReviewAssignment[] {
  const firstReview: ReviewRecord = {
    version: 1,
    submittedAt: "2026-12-02T12:00:00.000Z",
    recommendation: "revise",
    comments:
      "Уточните описание выборки и источники данных. Добавьте ограничения предложенного метода.",
  };
  return [
    {
      id: "review-0067-v2",
      submissionId: "demo-revision",
      number: "0067",
      title: "Применение машинного обучения для анализа качества воздуха",
      section: "Информатика",
      abstract:
        "Сравниваются модели машинного обучения для прогноза качества воздуха.",
      version: 2,
      fileName: "анализ-качества-воздуха-v2.docx",
      uploadedAt: "2026-12-03T08:30:00.000Z",
      changeDescription:
        "Уточнил выборку, добавил ссылки на источники данных и ограничения модели.",
      dueAt: "2026-12-06T20:00:00.000Z",
      previousReviews: [firstReview],
    },
    {
      id: "review-0099-v1",
      submissionId: "demo-review",
      number: "0099",
      title: "Переработка пластика в строительные материалы",
      section: "Экология",
      abstract:
        "Исследуются композитные материалы на основе вторичного пластика.",
      version: 1,
      fileName: "переработка-пластика.docx",
      uploadedAt: "2026-12-01T10:00:00.000Z",
      changeDescription: "Первоначальная версия",
      dueAt: "2026-12-05T20:00:00.000Z",
      previousReviews: [],
    },
    {
      id: "review-0142-v1",
      submissionId: "demo-submission-0142",
      number: "0142",
      title: "Оптимизация энергопотребления университетского корпуса",
      section: "Инженерия",
      abstract:
        "Предлагается система мониторинга и регулирования энергопотребления на основе данных датчиков.",
      version: 1,
      fileName: "энергопотребление-корпуса.pdf",
      uploadedAt: createdAt,
      changeDescription: "Первоначальная версия",
      dueAt: "2026-12-08T20:00:00.000Z",
      previousReviews: [],
    },
  ];
}

function read(reviewerId: string): ReviewAssignment[] {
  try {
    const raw = localStorage.getItem(keyFor(reviewerId));
    if (raw === null) {
      const initial = reviewerId === "demo-reviewer" ? demoAssignments() : [];
      write(reviewerId, initial);
      return initial;
    }
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) throw new Error("invalid");
    return value as ReviewAssignment[];
  } catch {
    throw new Error(
      "Не удалось прочитать демо-очередь рецензента. Обновите локальные данные конференции.",
    );
  }
}

function write(reviewerId: string, assignments: ReviewAssignment[]) {
  try {
    localStorage.setItem(keyFor(reviewerId), JSON.stringify(assignments));
  } catch {
    throw new Error(
      "Не удалось сохранить рецензию в этом браузере. Освободите место и повторите.",
    );
  }
}

function readCombined(reviewerId: string): ReviewAssignment[] {
  const local = read(reviewerId);
  const receipts = readSharedReviewReceipts();
  const assigned = readSharedReviewerAssignments()
    .filter((item) => item.reviewerId === reviewerId)
    .map((item): ReviewAssignment => {
      const localMatch = local.find(
        (entry) =>
          entry.submissionId === item.submissionId &&
          entry.version === item.version,
      );
      const receipt = receipts.find((entry) => entry.assignmentId === item.id);
      const existingReview = receipt
        ? undefined
        : localMatch?.review
          ? {
              assignmentId: item.id,
              submissionId: item.submissionId,
              reviewerId,
              version: item.version,
              submittedAt: localMatch.review.submittedAt,
              recommendation: localMatch.review.recommendation,
              comments: localMatch.review.comments,
            }
          : undefined;
      if (existingReview) writeSharedReviewReceipt(existingReview);
      const sharedReceipt = receipt ?? existingReview;
      const previousReviews: ReviewRecord[] = receipts
        .filter(
          (entry) =>
            entry.submissionId === item.submissionId &&
            entry.reviewerId === reviewerId &&
            entry.version < item.version,
        )
        .sort((a, b) => a.version - b.version)
        .map(({ version, submittedAt, recommendation, comments }) => ({
          version,
          submittedAt,
          recommendation,
          comments,
        }));
      return {
        ...item,
        previousReviews,
        ...(localMatch?.draft && !sharedReceipt
          ? { draft: localMatch.draft }
          : {}),
        ...(sharedReceipt
          ? {
              review: {
                version: sharedReceipt.version,
                submittedAt: sharedReceipt.submittedAt,
                recommendation: sharedReceipt.recommendation,
                comments: sharedReceipt.comments,
              },
            }
          : {}),
      };
    });
  const assignedVersions = new Set(
    assigned.map((item) => `${item.submissionId}:${item.version}`),
  );
  return [
    ...local.filter(
      (item) =>
        item.id.startsWith("review-") &&
        !assignedVersions.has(`${item.submissionId}:${item.version}`),
    ),
    ...assigned,
  ];
}

function byId(assignments: ReviewAssignment[], id: string) {
  const assignment = assignments.find((item) => item.id === id);
  if (!assignment) throw new Error("Назначение не найдено.");
  if (assignment.review)
    throw new Error("Отправленное заключение нельзя изменить.");
  return assignment;
}

export const demoReviewsService: ReviewsService = {
  async list(reviewerId) {
    return readCombined(reviewerId).sort(
      (a, b) => Date.parse(a.dueAt) - Date.parse(b.dueAt),
    );
  },

  async saveDraft(reviewerId, assignmentId, draft) {
    const assignments = readCombined(reviewerId);
    const assignment = byId(assignments, assignmentId);
    const next: ReviewAssignment = {
      ...assignment,
      draft: {
        recommendation: draft.recommendation,
        comments: draft.comments,
        updatedAt: new Date().toISOString(),
      },
    };
    write(
      reviewerId,
      assignments.map((item) => (item.id === assignmentId ? next : item)),
    );
    return next;
  },

  async submit(reviewerId, assignmentId, draft) {
    if (!draft.recommendation)
      throw new Error("Выберите рекомендацию перед отправкой.");
    const assignments = readCombined(reviewerId);
    const assignment = byId(assignments, assignmentId);
    const review: ReviewRecord = {
      version: assignment.version,
      submittedAt: new Date().toISOString(),
      recommendation: draft.recommendation,
      comments: draft.comments.trim(),
    };
    const next: ReviewAssignment = { ...assignment, review, draft: undefined };
    write(
      reviewerId,
      assignments.map((item) => (item.id === assignmentId ? next : item)),
    );
    if (
      readSharedReviewerAssignments().some((item) => item.id === assignment.id)
    ) {
      writeSharedReviewReceipt({
        assignmentId: assignment.id,
        submissionId: assignment.submissionId,
        reviewerId,
        version: assignment.version,
        submittedAt: review.submittedAt,
        recommendation: review.recommendation,
        comments: review.comments,
      });
      recordAutomaticMail(
        "Получено заключение по заявке № " + assignment.number,
        "Версия v" + assignment.version + ": " + review.comments,
        "organizer@example.org",
      );
    }
    return next;
  },
};
