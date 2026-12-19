import type { Submission, SubmissionStatus } from "../submissions/model";
import type { OrganizerDecision } from "../submissions/demoSharedState";

export type OrganizerReview = {
  reviewerId: string;
  reviewerName: string;
  version: number;
  recommendation: "accept" | "revise" | "reject";
  comments: string;
  submittedAt: string;
};

export type ReviewerAssignment = {
  reviewerId: string;
  reviewerName: string;
  expertise: string[];
  version: number;
  dueAt: string;
};

export type OrganizerSubmission = Submission & {
  ownerId: string;
  ownerName: string;
  reviewers: ReviewerAssignment[];
  reviews: OrganizerReview[];
  organizerDecision?: Omit<OrganizerDecision, "submissionId">;
};

export type ReviewerDirectoryItem = {
  id: string;
  name: string;
  sections: string[];
};

export type DecisionInput = {
  version: number;
  status: Extract<
    SubmissionStatus,
    "accepted" | "revision_required" | "rejected"
  >;
  comment: string;
  correctionDeadline?: string;
};

export interface OrganizerService {
  list(): Promise<OrganizerSubmission[]>;
  get(id: string): Promise<OrganizerSubmission | undefined>;
  reviewers(): Promise<ReviewerDirectoryItem[]>;
  assignReviewers(
    id: string,
    version: number,
    reviewerIds: string[],
    dueAt: string,
  ): Promise<OrganizerSubmission>;
  decide(id: string, input: DecisionInput): Promise<OrganizerSubmission>;
}
