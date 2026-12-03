export type ReviewRecommendation = "accept" | "revise" | "reject";

export type ReviewRecord = {
  version: number;
  submittedAt: string;
  recommendation: ReviewRecommendation;
  comments: string;
};

export type ReviewAssignment = {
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
  previousReviews: ReviewRecord[];
  draft?: {
    recommendation?: ReviewRecommendation;
    comments: string;
    updatedAt: string;
  };
  review?: ReviewRecord;
};

export type ReviewDraft = {
  recommendation?: ReviewRecommendation;
  comments: string;
};

export interface ReviewsService {
  list(reviewerId: string): Promise<ReviewAssignment[]>;
  saveDraft(
    reviewerId: string,
    assignmentId: string,
    draft: ReviewDraft,
  ): Promise<ReviewAssignment>;
  submit(
    reviewerId: string,
    assignmentId: string,
    draft: ReviewDraft,
  ): Promise<ReviewAssignment>;
}
