import type { Submission, SubmissionStatus } from "./model";

const INDEX_KEY = "conference.demo-submission-index.v1";
const DECISIONS_KEY = "conference.demo-organizer-decisions.v1";
const PUBLIC_KEY = "conference.demo-public-reports.v1";
const PUBLIC_OVERRIDES_KEY = "conference.demo-public-overrides.v1";
const REVIEW_ASSIGNMENTS_KEY = "conference.demo-review-assignments.v1";
const REVIEW_RECEIPTS_KEY = "conference.demo-review-receipts.v1";

export type SubmissionIndexEntry = {
  ownerId: string;
  submission: Submission;
};

export type OrganizerDecision = {
  submissionId: string;
  version: number;
  status: Extract<
    SubmissionStatus,
    "accepted" | "revision_required" | "rejected"
  >;
  comment: string;
  correctionDeadline?: string;
  decidedAt: string;
};

export type PublicReport = {
  id: number;
  submissionId: string;
  section: "Информатика" | "Инженерия" | "Экономика" | "Экология";
  title: string;
  authors: string;
  affiliation: string;
  abstract: string;
};

export type SharedReviewerAssignment = {
  id: string;
  submissionId: string;
  number: string;
  title: string;
  section: string;
  abstract: string;
  version: number;
  fileName: string;
  uploadedAt: string;
  changeDescription: string;
  dueAt: string;
  reviewerId: string;
};

export type SharedReviewReceipt = {
  assignmentId: string;
  submissionId: string;
  reviewerId: string;
  version: number;
  submittedAt: string;
  recommendation: "accept" | "revise" | "reject";
  comments: string;
};

export function readSubmissionIndex(): SubmissionIndexEntry[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(INDEX_KEY) ?? "[]");
    if (!Array.isArray(value)) return [];
    return value.filter(
      (entry): entry is SubmissionIndexEntry =>
        typeof entry === "object" &&
        entry !== null &&
        typeof (entry as Record<string, unknown>).ownerId === "string" &&
        typeof (entry as Record<string, unknown>).submission === "object",
    );
  } catch {
    return [];
  }
}

export function indexSubmission(ownerId: string, submission: Submission) {
  try {
    const current = readSubmissionIndex();
    const next = current.filter(
      (entry) =>
        !(entry.ownerId === ownerId && entry.submission.id === submission.id),
    );
    next.push({ ownerId, submission });
    localStorage.setItem(INDEX_KEY, JSON.stringify(next));
    notifyChanged();
  } catch {
    // The participant's own save remains authoritative when the optional demo index is full.
  }
}

export function readOrganizerDecisions(): Record<string, OrganizerDecision> {
  try {
    const value: unknown = JSON.parse(
      localStorage.getItem(DECISIONS_KEY) ?? "{}",
    );
    return typeof value === "object" && value !== null
      ? (value as Record<string, OrganizerDecision>)
      : {};
  } catch {
    return {};
  }
}

export function writeOrganizerDecision(decision: OrganizerDecision) {
  const decisions = readOrganizerDecisions();
  decisions[decision.submissionId] = decision;
  localStorage.setItem(DECISIONS_KEY, JSON.stringify(decisions));
  notifyChanged();
}

export function readPublicReports(): PublicReport[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(PUBLIC_KEY) ?? "[]");
    return Array.isArray(value) ? (value as PublicReport[]) : [];
  } catch {
    return [];
  }
}

export function readPublicOverrides(): string[] {
  try {
    const value: unknown = JSON.parse(
      localStorage.getItem(PUBLIC_OVERRIDES_KEY) ?? "[]",
    );
    return Array.isArray(value) &&
      value.every((item) => typeof item === "string")
      ? value
      : [];
  } catch {
    return [];
  }
}

export function writePublicRegistry(
  reports: PublicReport[],
  overriddenSubmissionIds: string[],
) {
  localStorage.setItem(PUBLIC_KEY, JSON.stringify(reports));
  localStorage.setItem(
    PUBLIC_OVERRIDES_KEY,
    JSON.stringify(overriddenSubmissionIds),
  );
  notifyChanged();
}

export function readSharedReviewerAssignments(): SharedReviewerAssignment[] {
  try {
    const value: unknown = JSON.parse(
      localStorage.getItem(REVIEW_ASSIGNMENTS_KEY) ?? "[]",
    );
    return Array.isArray(value) ? (value as SharedReviewerAssignment[]) : [];
  } catch {
    return [];
  }
}

export function replaceSharedReviewerAssignments(
  submissionId: string,
  version: number,
  assignments: SharedReviewerAssignment[],
) {
  const remaining = readSharedReviewerAssignments().filter(
    (item) => item.submissionId !== submissionId || item.version !== version,
  );
  localStorage.setItem(
    REVIEW_ASSIGNMENTS_KEY,
    JSON.stringify([...remaining, ...assignments]),
  );
  notifyChanged();
}

export function readSharedReviewReceipts(): SharedReviewReceipt[] {
  try {
    const value: unknown = JSON.parse(
      localStorage.getItem(REVIEW_RECEIPTS_KEY) ?? "[]",
    );
    return Array.isArray(value) ? (value as SharedReviewReceipt[]) : [];
  } catch {
    return [];
  }
}

export function reviewStatus(submission: Submission): SubmissionStatus {
  if (
    !["submitted", "in_review", "awaiting_decision"].includes(submission.status)
  )
    return submission.status;
  const version = submission.versions.at(-1)?.number;
  const assignments = readSharedReviewerAssignments().filter(
    (item) => item.submissionId === submission.id && item.version === version,
  );
  if (!assignments.length)
    return submission.status === "awaiting_decision"
      ? "in_review"
      : submission.status;
  const receipts = readSharedReviewReceipts();
  return assignments.every((assignment) =>
    receipts.some((receipt) => receipt.assignmentId === assignment.id),
  )
    ? "awaiting_decision"
    : "in_review";
}

export function writeSharedReviewReceipt(receipt: SharedReviewReceipt) {
  const remaining = readSharedReviewReceipts().filter(
    (item) => item.assignmentId !== receipt.assignmentId,
  );
  localStorage.setItem(
    REVIEW_RECEIPTS_KEY,
    JSON.stringify([...remaining, receipt]),
  );
  notifyChanged();
}

export function notifyChanged() {
  window.dispatchEvent(new Event("conference-demo-state-changed"));
}
