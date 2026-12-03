export type SubmissionStatus =
  | "draft"
  | "submitted"
  | "in_review"
  | "awaiting_decision"
  | "revision_required"
  | "accepted"
  | "rejected";

export type Author = { name: string; organization: string };
export type SubmissionEvent = { date: string; title: string; detail?: string };
export type SubmissionVersion = {
  number: number;
  fileName: string;
  uploadedAt: string;
  changeDescription: string;
  comments: string[];
};
export type Submission = {
  id: string;
  number?: string;
  title: string;
  section: string;
  abstract: string;
  authors: Author[];
  contactEmail: string;
  status: SubmissionStatus;
  step: 1 | 2 | 3;
  createdAt: string;
  updatedAt: string;
  deadline?: string;
  draftFileName?: string;
  organizerDecision?: {
    status: Extract<
      SubmissionStatus,
      "accepted" | "revision_required" | "rejected"
    >;
    version: number;
    comment: string;
    correctionDeadline?: string;
    decidedAt: string;
  };
  versions: SubmissionVersion[];
  events: SubmissionEvent[];
};
export type SubmissionDraft = Pick<
  Submission,
  "id" | "title" | "section" | "abstract" | "authors" | "contactEmail" | "step"
> & { draftFile?: File };
export type CorrectionSubmission = { file: File; changeDescription: string };

export interface SubmissionsService {
  list(userId: string): Promise<Submission[]>;
  get(userId: string, id: string): Promise<Submission | undefined>;
  saveDraft(userId: string, draft: SubmissionDraft): Promise<Submission>;
  submit(
    userId: string,
    draft: SubmissionDraft,
    file: File,
  ): Promise<Submission>;
  deleteDraft(userId: string, id: string): Promise<void>;
  addVersion(
    userId: string,
    id: string,
    correction: CorrectionSubmission,
  ): Promise<Submission>;
}
