import { ApiError, apiJson, apiRequest, jsonBody } from "./api";
import type { OrganizerService, OrganizerSubmission } from "./admin/model";
import type {
  Author,
  Submission,
  SubmissionDraft,
  SubmissionsService,
} from "./submissions/model";
import type {
  ReviewAssignment,
  ReviewDraft,
  ReviewRecord,
  ReviewsService,
} from "./reviews/model";

type Decision = "accepted" | "revision" | "rejected";
type Report = {
  id: number;
  uploader_id: number;
  section_id: number | null;
  title: string | null;
  authors: string | null;
  affiliation: string | null;
  authors_data: Author[] | null;
  annotation: string | null;
  contact_email: string | null;
  status: "draft" | "submitted" | "under_review" | Decision;
  created_at: string;
  updated_at: string;
};
type Version = {
  version_number: number;
  file_name: string;
  uploaded_at: string;
  change_description: string | null;
  organizer_decision: Decision | null;
  organizer_comment: string | null;
  revision_deadline: string | null;
  decided_at: string | null;
};
type Event = { created_at: string; title: string; detail: string | null };
type Feedback = {
  comments: Record<number, string[]>;
  awaiting_decision: boolean;
};
type Section = { id: number; title: string };
type CompletedReview = {
  version_number: number;
  decision: Decision;
  comments: string[];
  reviewed_at: string;
};
const recommendation = {
  accepted: "accept",
  revision: "revise",
  rejected: "reject",
} as const;
const decisions = {
  accept: "accepted",
  revise: "revision",
  reject: "rejected",
} as const;
const status = (value: Decision) =>
  value === "revision" ? "revision_required" : value;
const number = (id: number) => String(id).padStart(4, "0");
export const sectionsApi = () => apiJson<Section[]>("/sections");
export const fileLink = (id: string, version: number) =>
  `/api/abstracts/${id}/versions/${version}/file`;

function submission(
  report: Report,
  section: string,
  versions: Version[],
  events: Event[],
  feedback: Feedback,
): Submission {
  const latest = versions.at(-1);
  return {
    id: String(report.id),
    number: report.status === "draft" ? undefined : number(report.id),
    title: report.title ?? "",
    section,
    abstract: report.annotation ?? "",
    authors:
      report.authors_data ??
      (report.authors
        ? [{ name: report.authors, organization: report.affiliation ?? "" }]
        : []),
    contactEmail: report.contact_email ?? "",
    status:
      report.status === "under_review"
        ? feedback.awaiting_decision
          ? "awaiting_decision"
          : "in_review"
        : report.status === "revision"
          ? "revision_required"
          : report.status,
    step:
      report.contact_email && report.authors_data?.length
        ? 3
        : report.title && report.section_id && report.annotation
          ? 2
          : 1,
    createdAt: report.created_at,
    updatedAt: report.updated_at,
    draftFileName: report.status === "draft" ? latest?.file_name : undefined,
    deadline: latest?.revision_deadline ?? undefined,
    organizerDecision:
      latest?.organizer_decision && latest.decided_at
        ? {
            status: status(latest.organizer_decision),
            version: latest.version_number,
            comment: latest.organizer_comment ?? "",
            correctionDeadline: latest.revision_deadline ?? undefined,
            decidedAt: latest.decided_at,
          }
        : undefined,
    versions: versions.map((item) => ({
      number: item.version_number,
      fileName: item.file_name,
      uploadedAt: item.uploaded_at,
      changeDescription: item.change_description ?? "",
      comments: feedback.comments[item.version_number] ?? [],
    })),
    events: events.map((event) => ({
      date: event.created_at,
      title: event.title,
      detail: event.detail ?? undefined,
    })),
  };
}

async function participantReport(report: Report, sections: Section[]) {
  const path = `/abstracts/${report.id}`;
  const [versions, events, feedback] = await Promise.all([
    apiJson<Version[]>(`${path}/versions`),
    apiJson<Event[]>(`${path}/events`),
    apiJson<Feedback>(`${path}/feedback`),
  ]);
  return submission(
    report,
    sections.find((item) => item.id === report.section_id)?.title ?? "",
    versions,
    events,
    feedback,
  );
}

const createdDrafts = new Map<string, number>();
async function save(draft: SubmissionDraft) {
  const sections = await sectionsApi();
  const id = /^\d+$/.test(draft.id)
    ? Number(draft.id)
    : createdDrafts.get(draft.id);
  const report = await apiJson<Report>(
    id ? `/abstracts/${id}` : "/abstracts",
    jsonBody(id ? "PATCH" : "POST", {
      title: draft.title.trim(),
      annotation: draft.abstract.trim(),
      section_id:
        sections.find((item) => item.title === draft.section)?.id ?? null,
      authors_data: draft.authors,
      contact_email: draft.contactEmail.trim() || null,
    }),
  );
  if (!id) createdDrafts.set(draft.id, report.id);
  return { report, sections };
}

async function upload(id: string | number, file: File, description: string) {
  const body = new FormData();
  body.set("file", file);
  body.set("change_description", description);
  await apiJson(`/abstracts/${id}/versions`, { method: "POST", body });
}

export const submissionsApi: SubmissionsService = {
  async list() {
    const [reports, sections] = await Promise.all([
      apiJson<Report[]>("/abstracts"),
      sectionsApi(),
    ]);
    const items = await Promise.all(
      reports.map((report) => participantReport(report, sections)),
    );
    return items.sort(
      (a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt),
    );
  },
  async get(_user, id) {
    if (!/^\d+$/.test(id)) return undefined;
    try {
      const [report, sections] = await Promise.all([
        apiJson<Report>(`/abstracts/${id}`),
        sectionsApi(),
      ]);
      return await participantReport(report, sections);
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return undefined;
      throw error;
    }
  },
  async saveDraft(_user, draft) {
    const { report, sections } = await save(draft);
    if (draft.draftFile)
      await upload(report.id, draft.draftFile, "Первоначальная версия");
    return participantReport(report, sections);
  },
  async submit(_user, draft, file) {
    const { report, sections } = await save(draft);
    await upload(report.id, file, "Первоначальная версия");
    const submitted = await apiJson<Report>(`/abstracts/${report.id}/submit`, {
      method: "POST",
    });
    return participantReport(submitted, sections);
  },
  async deleteDraft(_user, id) {
    await apiRequest(`/abstracts/${id}`, { method: "DELETE" });
  },
  async addVersion(user, id, correction) {
    await upload(id, correction.file, correction.changeDescription);
    const updated = await this.get(user, id);
    if (!updated) throw new Error("Заявка не найдена");
    return updated;
  },
};

export async function getSubmissionFile(
  _user: string,
  id: string,
  version: number,
) {
  if (!/^\d+$/.test(id)) return undefined;
  if (version === 0) {
    const versions = await apiJson<Version[]>(`/abstracts/${id}/versions`);
    version = versions.at(-1)?.version_number ?? 0;
  }
  if (!version) return undefined;
  return (await apiRequest(`/abstracts/${id}/versions/${version}/file`)).blob();
}

type OrganizerReport = Report & {
  owner_name: string;
  section_title: string | null;
  versions: Version[];
  events: Event[];
  reviews: {
    reviewer_id: number;
    reviewer_name: string;
    version_number: number;
    due_at: string | null;
    status: string;
    decision: Decision | null;
    comments: string[] | null;
    reviewed_at: string | null;
  }[];
};
function organizerReport(report: OrganizerReport): OrganizerSubmission {
  const latest = report.versions.at(-1)?.version_number;
  const currentReviews = report.reviews.filter(
    (row) => row.version_number === latest,
  );
  return {
    ...submission(
      report,
      report.section_title ?? "",
      report.versions,
      report.events,
      {
        comments: {},
        awaiting_decision:
          currentReviews.length > 0 &&
          currentReviews.every((row) => row.status === "completed"),
      },
    ),
    ownerId: String(report.uploader_id),
    ownerName: report.owner_name,
    reviewers: report.reviews.map((row) => ({
      reviewerId: String(row.reviewer_id),
      reviewerName: row.reviewer_name,
      version: row.version_number,
      expertise: [],
      dueAt: row.due_at ?? "",
    })),
    reviews: report.reviews.flatMap((row) =>
      row.decision && row.reviewed_at
        ? [
            {
              reviewerId: String(row.reviewer_id),
              reviewerName: row.reviewer_name,
              version: row.version_number,
              recommendation: recommendation[row.decision],
              comments: row.comments?.join("\n") ?? "",
              submittedAt: row.reviewed_at,
            },
          ]
        : [],
    ),
  };
}
const organizerPath = "/organizer/abstracts";
export const organizerApi: OrganizerService = {
  async list() {
    return (await apiJson<OrganizerReport[]>(organizerPath)).map(
      organizerReport,
    );
  },
  async get(id) {
    try {
      return organizerReport(
        await apiJson<OrganizerReport>(`${organizerPath}/${id}`),
      );
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return undefined;
      throw error;
    }
  },
  async reviewers() {
    return (
      await apiJson<{ id: number; full_name: string }[]>("/organizer/reviewers")
    ).map((row) => ({ id: String(row.id), name: row.full_name, sections: [] }));
  },
  async assignReviewers(id, version, reviewerIds, dueAt) {
    await apiJson(
      `${organizerPath}/${id}/versions/${version}/assignments`,
      jsonBody("PUT", { reviewer_ids: reviewerIds.map(Number), due_at: dueAt }),
    );
    return organizerReport(
      await apiJson<OrganizerReport>(`${organizerPath}/${id}`),
    );
  },
  async decide(id, input) {
    return organizerReport(
      await apiJson<OrganizerReport>(
        `${organizerPath}/${id}/decision`,
        jsonBody("POST", {
          version_number: input.version,
          decision:
            input.status === "revision_required" ? "revision" : input.status,
          comment: input.comment,
          revision_deadline: input.correctionDeadline,
        }),
      ),
    );
  },
};

type Queue = {
  id: number;
  abstract_id: number;
  title: string;
  section: string;
  annotation: string;
  version_number: number;
  file_name: string;
  uploaded_at: string;
  change_description: string | null;
  due_at: string | null;
  previous_reviews: CompletedReview[];
  review: CompletedReview | null;
  draft_decision: Decision | null;
  draft_comments: string | null;
  draft_updated_at: string | null;
};
const reviewRecord = (row: CompletedReview): ReviewRecord => ({
  version: row.version_number,
  submittedAt: row.reviewed_at,
  recommendation: recommendation[row.decision],
  comments: row.comments.join("\n"),
});
function assignment(row: Queue): ReviewAssignment {
  return {
    id: String(row.id),
    submissionId: String(row.abstract_id),
    number: number(row.abstract_id),
    title: row.title,
    section: row.section,
    abstract: row.annotation,
    version: row.version_number,
    fileName: row.file_name,
    uploadedAt: row.uploaded_at,
    changeDescription: row.change_description ?? "",
    dueAt: row.due_at ?? "",
    previousReviews: row.previous_reviews.map(reviewRecord),
    review: row.review ? reviewRecord(row.review) : undefined,
    draft: row.draft_updated_at
      ? {
          recommendation: row.draft_decision
            ? recommendation[row.draft_decision]
            : undefined,
          comments: row.draft_comments ?? "",
          updatedAt: row.draft_updated_at,
        }
      : undefined,
  };
}
function reviewBody(method: string, draft: ReviewDraft) {
  return jsonBody(method, {
    decision: draft.recommendation ? decisions[draft.recommendation] : null,
    comments: draft.comments,
  });
}
export const reviewsApi: ReviewsService = {
  async list() {
    return (await apiJson<Queue[]>("/reviews")).map(assignment);
  },
  async saveDraft(_user, id, draft) {
    return assignment(
      await apiJson<Queue>(`/reviews/${id}/draft`, reviewBody("PATCH", draft)),
    );
  },
  async submit(_user, id, draft) {
    return assignment(
      await apiJson<Queue>(`/reviews/${id}/submit`, reviewBody("POST", draft)),
    );
  },
};
