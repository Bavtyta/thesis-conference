import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/useAuth";
import { fileLink, reviewsApi } from "../conferenceApi";
import type { ReviewAssignment, ReviewRecommendation } from "./model";

const recommendationOptions: {
  value: ReviewRecommendation;
  title: string;
  description: string;
}[] = [
  {
    value: "accept",
    title: "Принять",
    description: "Работа соответствует требованиям.",
  },
  {
    value: "revise",
    title: "Доработать",
    description: "Нужны исправления и повторная проверка.",
  },
  {
    value: "reject",
    title: "Отклонить",
    description: "Работа не соответствует критериям конференции.",
  },
];

function formatDue(value: string) {
  return new Date(value).toLocaleString("ru-RU", {
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function recommendationLabel(value: ReviewRecommendation) {
  return {
    accept: "Рекомендовано принять",
    revise: "Рекомендована доработка",
    reject: "Рекомендовано отклонить",
  }[value];
}

function ReviewerHeader() {
  const { user, logout } = useAuth();
  if (!user) return null;
  const initials = user.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? "")
    .join("")
    .toLocaleUpperCase("ru");

  return (
    <header className="participant-header">
      <Link to="/" className="participant-logo">
        НАУКА / 2027
      </Link>
      <nav aria-label="Кабинет рецензента">
        <Link to="/reviewer" className="active">
          Работы на проверке
        </Link>
        <Link to="/reports">Принятые доклады</Link>
      </nav>
      <div className="participant-user">
        <span className="participant-avatar" aria-hidden="true">
          {initials}
        </span>
        <span className="participant-user-name">{user.name}</span>
        <button type="button" className="participant-logout" onClick={logout}>
          Выйти
        </button>
      </div>
    </header>
  );
}

export function ReviewerApp() {
  const { user } = useAuth();
  const [assignments, setAssignments] = useState<ReviewAssignment[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const reviewerId = user?.id;
    if (!reviewerId) return;
    let active = true;
    void reviewsApi
      .list(reviewerId)
      .then((items) => {
        if (active) setAssignments(items);
      })
      .catch((reason: unknown) => {
        if (active)
          setError(
            reason instanceof Error
              ? reason.message
              : "Не удалось загрузить очередь назначений.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user?.id]);

  const visibleAssignments = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("ru");
    return assignments
      .filter((item) =>
        [item.number, item.title, item.section].some((value) =>
          value.toLocaleLowerCase("ru").includes(normalized),
        ),
      )
      .sort(
        (a, b) =>
          Number(Boolean(a.review)) - Number(Boolean(b.review)) ||
          Date.parse(a.dueAt) - Date.parse(b.dueAt) ||
          b.version - a.version,
      );
  }, [assignments, query]);
  const selected =
    visibleAssignments.find((item) => item.id === selectedId) ??
    visibleAssignments[0];
  const pendingCount = assignments.filter((item) => !item.review).length;

  function updateAssignment(next: ReviewAssignment) {
    setAssignments((current) =>
      current.map((item) => (item.id === next.id ? next : item)),
    );
  }

  return (
    <>
      <ReviewerHeader />
      <main className="reviewer-page">
        {loading ? (
          <p role="status">Загружаем назначения…</p>
        ) : error ? (
          <div className="reviewer-error" role="alert">
            {error}
            <button type="button" onClick={() => window.location.reload()}>
              Повторить
            </button>
          </div>
        ) : (
          <div className="reviewer-layout">
            <aside
              className="review-queue"
              aria-labelledby="review-queue-title"
            >
              <div className="review-queue-heading">
                <div>
                  <h1 id="review-queue-title">Работы на проверке</h1>
                  <span>{pendingCount} ожидают заключения</span>
                </div>
              </div>
              <label className="review-search">
                <span className="visually-hidden">Найти работу</span>
                <input
                  type="search"
                  placeholder="Поиск по названию или номеру"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </label>
              <p className="review-sort-note">
                Активные назначения по сроку проверки
              </p>
              {visibleAssignments.length ? (
                <div className="review-queue-list">
                  {visibleAssignments.map((item) => (
                    <button
                      type="button"
                      className={
                        "review-queue-card" +
                        (selected?.id === item.id ? " selected" : "")
                      }
                      aria-pressed={selected?.id === item.id}
                      key={item.id}
                      onClick={() => setSelectedId(item.id)}
                    >
                      <span className="review-card-number">
                        Заявка № {item.number} · v{item.version}
                      </span>
                      <strong>{item.title}</strong>
                      <span className="review-card-meta">
                        <span>{item.section}</span>
                        <span
                          className={item.review ? "review-done" : "review-due"}
                        >
                          {item.review
                            ? "Заключение отправлено"
                            : formatDue(item.dueAt)}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="review-empty">
                  <strong>
                    {assignments.length
                      ? "Ничего не найдено"
                      : "Очередь пока пуста"}
                  </strong>
                  <span>
                    {assignments.length
                      ? "Измените поисковый запрос."
                      : "Новые назначения появятся здесь."}
                  </span>
                </div>
              )}
            </aside>

            {selected ? (
              <>
                <ReviewWork assignment={selected} />
                <ReviewForm
                  key={selected.id}
                  assignment={selected}
                  reviewerId={user?.id ?? ""}
                  onUpdated={updateAssignment}
                />
              </>
            ) : (
              <div className="review-no-selection">
                Выберите работу, чтобы открыть материалы и заключение.
              </div>
            )}
          </div>
        )}
      </main>
    </>
  );
}

function ReviewWork({ assignment }: { assignment: ReviewAssignment }) {
  return (
    <section className="review-work" aria-labelledby="review-work-title">
      <div className="review-work-topline">
        <span>
          Заявка № {assignment.number} · {assignment.section}
        </span>
        <span className="review-version-badge">
          Версия v{assignment.version}
        </span>
      </div>
      <h2 id="review-work-title">{assignment.title}</h2>
      <div className="review-deadline">
        <span>Срок заключения</span>
        <strong>{formatDue(assignment.dueAt)}</strong>
      </div>
      <section className="review-file-panel" aria-label="Файл и изменения">
        <span className="review-file-icon" aria-hidden="true">
          ▤
        </span>
        <div>
          <a href={fileLink(assignment.submissionId, assignment.version)}>
            {assignment.fileName}
          </a>
          <span>Загружен {formatDue(assignment.uploadedAt)}</span>
        </div>
      </section>
      <section className="review-change">
        <h3>Описание версии</h3>
        <p>{assignment.changeDescription}</p>
      </section>
      <section className="review-abstract">
        <h3>Аннотация</h3>
        <p>{assignment.abstract}</p>
      </section>
      {assignment.previousReviews.length > 0 && (
        <section className="previous-reviews">
          <h3>Предыдущие заключения</h3>
          {assignment.previousReviews.map((review) => (
            <article key={review.version}>
              <div>
                <strong>К версии v{review.version}</strong>
                <span>{formatDue(review.submittedAt)}</span>
              </div>
              <b
                className={
                  "recommendation-label recommendation-" + review.recommendation
                }
              >
                {recommendationLabel(review.recommendation)}
              </b>
              {review.comments && <p>{review.comments}</p>}
            </article>
          ))}
        </section>
      )}
      <p className="review-anonymous-note">
        Данные авторов скрыты для независимой оценки.
      </p>
    </section>
  );
}

function ReviewForm({
  assignment,
  reviewerId,
  onUpdated,
}: {
  assignment: ReviewAssignment;
  reviewerId: string;
  onUpdated: (assignment: ReviewAssignment) => void;
}) {
  const [recommendation, setRecommendation] = useState<
    ReviewRecommendation | undefined
  >(assignment.review?.recommendation ?? assignment.draft?.recommendation);
  const [comments, setComments] = useState(
    assignment.review?.comments ?? assignment.draft?.comments ?? "",
  );
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [savedAt, setSavedAt] = useState(assignment.draft?.updatedAt ?? "");

  const sentReview = assignment.review;

  async function saveDraft() {
    setBusy(true);
    setError("");
    try {
      const next = await reviewsApi.saveDraft(reviewerId, assignment.id, {
        recommendation,
        comments,
      });
      setSavedAt(next.draft?.updatedAt ?? "");
      onUpdated(next);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Не удалось сохранить черновик.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function confirmSubmit() {
    setBusy(true);
    setError("");
    try {
      const next = await reviewsApi.submit(reviewerId, assignment.id, {
        recommendation,
        comments,
      });
      onUpdated(next);
      setConfirming(false);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Не удалось отправить заключение.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="review-form-panel" aria-labelledby="review-form-title">
      <div className="review-form-heading">
        <h2 id="review-form-title">Заключение</h2>
        <span>К версии v{assignment.version}</span>
      </div>
      {sentReview ? (
        <div className="review-submitted" role="status">
          <span className="review-success-icon" aria-hidden="true">
            ✓
          </span>
          <strong>Заключение отправлено</strong>
          <span>{formatDue(sentReview.submittedAt)}</span>
          <b
            className={
              "recommendation-label recommendation-" + sentReview.recommendation
            }
          >
            {recommendationLabel(sentReview.recommendation)}
          </b>
          {sentReview.comments && <p>{sentReview.comments}</p>}
          <small>После отправки изменить заключение нельзя.</small>
        </div>
      ) : (
        <form
          onSubmit={(event: FormEvent<HTMLFormElement>) => {
            event.preventDefault();
            if (!recommendation) {
              setError("Выберите рекомендацию перед отправкой.");
              return;
            }
            setError("");
            setConfirming(true);
          }}
        >
          <fieldset className="recommendation-options">
            <legend>Рекомендация</legend>
            {recommendationOptions.map((option) => (
              <label
                className={
                  "recommendation-option" +
                  (recommendation === option.value ? " selected" : "")
                }
                key={option.value}
              >
                <input
                  type="radio"
                  name="recommendation"
                  value={option.value}
                  checked={recommendation === option.value}
                  onChange={() => setRecommendation(option.value)}
                />
                <span>
                  <strong>{option.title}</strong>
                  <small>{option.description}</small>
                </span>
              </label>
            ))}
          </fieldset>
          <label className="review-comments-field">
            Замечания и обоснование
            <textarea
              rows={7}
              maxLength={4000}
              placeholder="Опишите сильные стороны, замечания и рекомендации автору"
              value={comments}
              onChange={(event) => setComments(event.target.value)}
            />
            <small>{comments.length} / 4000</small>
          </label>
          {savedAt && (
            <p className="review-saved-at">
              Черновик сохранён {formatDue(savedAt)}
            </p>
          )}
          {error && (
            <p className="review-error" role="alert">
              {error}
            </p>
          )}
          <div className="review-form-actions">
            <button
              type="button"
              className="button outline"
              disabled={busy}
              onClick={() => void saveDraft()}
            >
              Сохранить черновик
            </button>
            <button type="submit" className="button primary" disabled={busy}>
              Отправить заключение
            </button>
          </div>
        </form>
      )}
      {confirming && (
        <div className="review-modal-backdrop" role="presentation">
          <section
            className="review-confirm-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="review-confirm-title"
          >
            <h3 id="review-confirm-title">Отправить заключение?</h3>
            <p>
              Заключение к версии v{assignment.version} нельзя будет изменить.
            </p>
            <div className="review-form-actions">
              <button
                type="button"
                className="button outline"
                disabled={busy}
                onClick={() => setConfirming(false)}
              >
                Вернуться к редактуре
              </button>
              <button
                type="button"
                className="button primary"
                disabled={busy}
                onClick={() => void confirmSubmit()}
              >
                {busy ? "Отправляем…" : "Подтвердить отправку"}
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
