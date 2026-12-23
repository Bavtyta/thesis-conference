import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Link,
  Navigate,
  NavLink,
  Route,
  Routes,
  useNavigate,
  useParams,
} from "react-router-dom";
import { useAuth } from "../auth/useAuth";
import { fileLink, organizerApi } from "../conferenceApi";
import { MailPage } from "./MailPage";
import type {
  DecisionInput,
  OrganizerSubmission,
  ReviewerDirectoryItem,
} from "./model";
import type { SubmissionStatus } from "../submissions/model";

const statusNames: Record<SubmissionStatus, string> = {
  draft: "Черновик",
  submitted: "Подана",
  awaiting_decision: "Ожидает решения",
  in_review: "На проверке",
  revision_required: "Требуются правки",
  accepted: "Принята",
  rejected: "Отклонена",
};

const reviewNames = {
  accept: "Рекомендовано принять",
  revise: "Рекомендована доработка",
  reject: "Рекомендовано отклонить",
};

function formattedDate(value: string) {
  return new Date(value).toLocaleString("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function OrganizerHeader() {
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
      <nav aria-label="Кабинет организатора">
        <NavLink
          to="/admin"
          end
          className={({ isActive }) => (isActive ? "active" : "")}
        >
          Заявки
        </NavLink>
        <NavLink
          to="/admin/mail"
          className={({ isActive }) => (isActive ? "active" : "")}
        >
          Рассылки
        </NavLink>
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

export function OrganizerApp() {
  const [items, setItems] = useState<OrganizerSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void organizerApi
      .list()
      .then((next) => {
        if (active) setItems(next);
      })
      .catch((reason: unknown) => {
        if (active)
          setError(
            reason instanceof Error
              ? reason.message
              : "Не удалось загрузить заявки.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function update(next: OrganizerSubmission) {
    setItems((current) =>
      current.map((item) => (item.id === next.id ? next : item)),
    );
  }

  return (
    <>
      <OrganizerHeader />
      <main className="organizer-page">
        {loading ? (
          <p role="status">Загружаем заявки…</p>
        ) : error ? (
          <div className="organizer-error" role="alert">
            {error}
          </div>
        ) : (
          <Routes>
            <Route index element={<OrganizerQueue items={items} />} />
            <Route path="mail" element={<MailPage items={items} />} />
            <Route
              path=":submissionId"
              element={<OrganizerDetail items={items} onUpdated={update} />}
            />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Routes>
        )}
      </main>
    </>
  );
}

function OrganizerQueue({ items }: { items: OrganizerSubmission[] }) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sectionFilter, setSectionFilter] = useState("all");
  const [page, setPage] = useState(1);
  const pageSize = 6;
  const filtered = useMemo(
    () =>
      items.filter((item) => {
        const text =
          `${item.number ?? ""} ${item.title} ${item.ownerName} ${item.authors.map((author) => author.name).join(" ")}`.toLocaleLowerCase(
            "ru",
          );
        return (
          (statusFilter === "all" || item.status === statusFilter) &&
          (sectionFilter === "all" || item.section === sectionFilter) &&
          text.includes(query.trim().toLocaleLowerCase("ru"))
        );
      }),
    [items, query, sectionFilter, statusFilter],
  );
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pageItems = filtered.slice((page - 1) * pageSize, page * pageSize);
  const counts = {
    all: items.length,
    submitted: items.filter((item) => item.status === "submitted").length,
    awaiting_decision: items.filter(
      (item) => item.status === "awaiting_decision",
    ).length,
    in_review: items.filter((item) => item.status === "in_review").length,
    revision_required: items.filter(
      (item) => item.status === "revision_required",
    ).length,
    accepted: items.filter((item) => item.status === "accepted").length,
    rejected: items.filter((item) => item.status === "rejected").length,
  };

  function resetPage() {
    setPage(1);
  }

  return (
    <>
      <div className="organizer-title-row">
        <div>
          <h1>Заявки</h1>
        </div>
        <span className="organizer-total">{items.length} всего</span>
      </div>
      <div className="organizer-stats">
        <button
          className={statusFilter === "all" ? "selected" : ""}
          onClick={() => {
            setStatusFilter("all");
            resetPage();
          }}
        >
          <span>Все заявки</span>
          <strong>{counts.all}</strong>
        </button>
        <button
          className={statusFilter === "submitted" ? "selected" : ""}
          onClick={() => {
            setStatusFilter("submitted");
            resetPage();
          }}
        >
          <span>Подана</span>
          <strong>{counts.submitted}</strong>
        </button>
        <button
          className={statusFilter === "awaiting_decision" ? "selected" : ""}
          onClick={() => {
            setStatusFilter("awaiting_decision");
            resetPage();
          }}
        >
          <span>Ожидает решения</span>
          <strong>{counts.awaiting_decision}</strong>
        </button>
        <button
          className={statusFilter === "in_review" ? "selected" : ""}
          onClick={() => {
            setStatusFilter("in_review");
            resetPage();
          }}
        >
          <span>На проверке</span>
          <strong>{counts.in_review}</strong>
        </button>
        <button
          className={statusFilter === "revision_required" ? "selected" : ""}
          onClick={() => {
            setStatusFilter("revision_required");
            resetPage();
          }}
        >
          <span>Правки</span>
          <strong>{counts.revision_required}</strong>
        </button>
        <button
          className={statusFilter === "accepted" ? "selected" : ""}
          onClick={() => {
            setStatusFilter("accepted");
            resetPage();
          }}
        >
          <span>Приняты</span>
          <strong>{counts.accepted}</strong>
        </button>
        <button
          className={statusFilter === "rejected" ? "selected" : ""}
          onClick={() => {
            setStatusFilter("rejected");
            resetPage();
          }}
        >
          <span>Отклонены</span>
          <strong>{counts.rejected}</strong>
        </button>
      </div>
      <section className="organizer-table-panel">
        <div className="organizer-table-toolbar">
          <label>
            <span className="visually-hidden">Поиск по заявкам</span>
            <input
              type="search"
              placeholder="Поиск по названию, номеру или автору"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                resetPage();
              }}
            />
          </label>
          <label>
            <span className="visually-hidden">Фильтр по секции</span>
            <select
              value={sectionFilter}
              onChange={(event) => {
                setSectionFilter(event.target.value);
                resetPage();
              }}
            >
              <option value="all">Все секции</option>
              {[...new Set(items.map((item) => item.section).filter(Boolean))]
                .sort()
                .map((section) => (
                  <option key={section}>{section}</option>
                ))}
            </select>
          </label>
        </div>
        {pageItems.length ? (
          <div className="organizer-table-scroll">
            <table className="organizer-table">
              <thead>
                <tr>
                  <th>Заявка</th>
                  <th>Автор</th>
                  <th>Секция</th>
                  <th>Версия</th>
                  <th>Рецензенты</th>
                  <th>Обновлена</th>
                  <th>Статус</th>
                  <th>
                    <span className="visually-hidden">Действие</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {pageItems.map((item) => (
                  <tr key={item.ownerId + item.id}>
                    <td>
                      <span className="admin-number">
                        {item.number ? `№ ${item.number}` : "Черновик"}
                      </span>
                      <strong>{item.title || "Без названия"}</strong>
                    </td>
                    <td>
                      {item.authors.map((author) => author.name).join(", ")}
                    </td>
                    <td>{item.section || "—"}</td>
                    <td>
                      {item.versions.at(-1)
                        ? `v${item.versions.at(-1)?.number}`
                        : "—"}
                    </td>
                    <td>
                      {item.reviewers.length
                        ? item.reviewers
                            .map((entry) => entry.reviewerName)
                            .join(", ")
                        : "Не назначены"}
                    </td>
                    <td>{formattedDate(item.updatedAt)}</td>
                    <td>
                      <StatusChip status={item.status} />
                    </td>
                    <td>
                      <Link
                        className="admin-open-link"
                        to={`/admin/${encodeURIComponent(item.id)}`}
                      >
                        Открыть
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="organizer-empty">
            <strong>Заявки не найдены</strong>
            <span>Измените фильтры или поисковый запрос.</span>
          </div>
        )}
        <div className="organizer-pagination">
          <span>
            {filtered.length
              ? `${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, filtered.length)} из ${filtered.length}`
              : "0 заявок"}
          </span>
          <div>
            <button
              disabled={page <= 1}
              onClick={() => setPage((value) => value - 1)}
            >
              Назад
            </button>
            <span>
              Страница {page} из {pages}
            </span>
            <button
              disabled={page >= pages}
              onClick={() => setPage((value) => value + 1)}
            >
              Дальше
            </button>
          </div>
        </div>
      </section>
    </>
  );
}

function StatusChip({ status }: { status: SubmissionStatus }) {
  return (
    <span className={`organizer-status organizer-status-${status}`}>
      {statusNames[status]}
    </span>
  );
}

function OrganizerDetail({
  items,
  onUpdated,
}: {
  items: OrganizerSubmission[];
  onUpdated: (item: OrganizerSubmission) => void;
}) {
  const { submissionId = "" } = useParams();
  const navigate = useNavigate();
  const item = items.find((entry) => entry.id === submissionId);
  const [assignmentOpen, setAssignmentOpen] = useState(false);
  const [decisionOpen, setDecisionOpen] = useState(false);
  if (!item)
    return (
      <div className="organizer-empty">
        <strong>Заявка не найдена</strong>
        <Link to="/admin">Вернуться к списку</Link>
      </div>
    );
  const latest = item.versions.at(-1);

  return (
    <>
      <Link className="organizer-back" to="/admin">
        ← Все заявки
      </Link>
      <div className="organizer-detail-heading">
        <div>
          <span className="organizer-eyebrow">
            Заявка № {item.number ?? "—"} · {item.section}
          </span>
          <h1>{item.title || "Без названия"}</h1>
        </div>
        <StatusChip status={item.status} />
      </div>
      <div className="organizer-detail-grid">
        <div className="organizer-detail-main">
          <section className="organizer-card">
            <div className="organizer-card-heading">
              <h2>Сведения о докладе</h2>
              <span>Создана {formattedDate(item.createdAt)}</span>
            </div>
            <dl className="organizer-facts">
              <div>
                <dt>Авторы</dt>
                <dd>
                  {item.authors
                    .map((author) => `${author.name} — ${author.organization}`)
                    .join("; ")}
                </dd>
              </div>
              <div>
                <dt>Контактный email</dt>
                <dd>
                  <a href={`mailto:${item.contactEmail}`}>
                    {item.contactEmail}
                  </a>
                </dd>
              </div>
              <div>
                <dt>Аннотация</dt>
                <dd>{item.abstract || "Аннотация не заполнена."}</dd>
              </div>
            </dl>
          </section>
          <section className="organizer-card">
            <div className="organizer-card-heading">
              <h2>Версии работы</h2>
              <span>{item.versions.length} версий</span>
            </div>
            {item.versions.length ? (
              item.versions
                .slice()
                .reverse()
                .map((version) => (
                  <article className="organizer-version" key={version.number}>
                    <div>
                      <strong>Версия v{version.number}</strong>
                      <time>{formattedDate(version.uploadedAt)}</time>
                    </div>
                    <a
                      className="organizer-file"
                      href={fileLink(item.id, version.number)}
                    >
                      ▤ {version.fileName}
                    </a>
                    <p>{version.changeDescription}</p>
                    {version.comments.length > 0 && (
                      <ul>
                        {version.comments.map((comment, index) => (
                          <li key={index}>{comment}</li>
                        ))}
                      </ul>
                    )}
                  </article>
                ))
            ) : (
              <p className="organizer-muted">Файл ещё не подан.</p>
            )}
          </section>
          <section className="organizer-card">
            <div className="organizer-card-heading">
              <h2>Заключения рецензентов</h2>
              <span>Решение принимает организатор</span>
            </div>
            {item.reviews.filter((review) => review.version === latest?.number)
              .length ? (
              item.reviews
                .filter((review) => review.version === latest?.number)
                .map((review) => (
                  <article
                    className="organizer-review"
                    key={review.reviewerId + review.version}
                  >
                    <div>
                      <strong>{review.reviewerName}</strong>
                      <span>
                        К версии v{review.version} ·{" "}
                        {formattedDate(review.submittedAt)}
                      </span>
                    </div>
                    <b
                      className={`review-recommendation review-recommendation-${review.recommendation}`}
                    >
                      {reviewNames[review.recommendation]}
                    </b>
                    {review.comments && <p>{review.comments}</p>}
                  </article>
                ))
            ) : (
              <p className="organizer-muted">
                Заключений по текущей версии пока нет.
              </p>
            )}
            {item.reviews.some(
              (review) => review.version !== latest?.number,
            ) && (
              <details className="organizer-old-reviews">
                <summary>Показать заключения по предыдущим версиям</summary>
                {item.reviews
                  .filter((review) => review.version !== latest?.number)
                  .map((review) => (
                    <p key={review.reviewerId + review.version}>
                      v{review.version} · {review.reviewerName} ·{" "}
                      {reviewNames[review.recommendation]} — {review.comments}
                    </p>
                  ))}
              </details>
            )}
          </section>
          <section className="organizer-card">
            <div className="organizer-card-heading">
              <h2>История заявки</h2>
            </div>
            <ol className="organizer-timeline">
              {item.events
                .slice()
                .reverse()
                .map((event, index) => (
                  <li key={event.date + event.title + index}>
                    <time>{formattedDate(event.date)}</time>
                    <strong>{event.title}</strong>
                    {event.detail && <span>{event.detail}</span>}
                  </li>
                ))}
            </ol>
          </section>
        </div>
        <aside className="organizer-detail-side">
          <section className="organizer-card organizer-assignments">
            <div className="organizer-card-heading">
              <h2>Назначения</h2>
              <button
                className="admin-text-button"
                disabled={
                  !["submitted", "in_review", "awaiting_decision"].includes(
                    item.status,
                  ) || !latest
                }
                onClick={() => setAssignmentOpen(true)}
              >
                {item.reviewers.some(
                  (reviewer) => reviewer.version === latest?.number,
                )
                  ? "Изменить"
                  : "Назначить"}
              </button>
            </div>
            {item.reviewers.length ? (
              item.reviewers.map((reviewer) => (
                <div
                  className="organizer-assignee"
                  key={reviewer.reviewerId + reviewer.version}
                >
                  <strong>{reviewer.reviewerName}</strong>
                  <span>
                    v{reviewer.version} · {reviewer.expertise.join(", ")}
                  </span>
                  <time>Срок: {formattedDate(reviewer.dueAt)}</time>
                </div>
              ))
            ) : (
              <p className="organizer-muted">Рецензенты ещё не назначены.</p>
            )}
          </section>
          <section className="organizer-card organizer-decision-card">
            <div className="organizer-card-heading">
              <h2>Решение</h2>
            </div>
            {item.organizerDecision ? (
              <div className="organizer-decision-result">
                <StatusChip status={item.organizerDecision.status} />
                <p>{item.organizerDecision.comment}</p>
                {item.organizerDecision.correctionDeadline && (
                  <span>
                    Срок исправлений:{" "}
                    {formattedDate(item.organizerDecision.correctionDeadline)}
                  </span>
                )}
                <small>
                  Решение по v{item.organizerDecision.version} ·{" "}
                  {formattedDate(item.organizerDecision.decidedAt)}
                </small>
              </div>
            ) : item.status === "awaiting_decision" ? (
              <>
                <p className="organizer-muted">
                  Заключения рецензентов — рекомендации. Итоговый вердикт
                  выносит организатор.
                </p>
                <button
                  className="button primary organizer-decision-button"
                  onClick={() => setDecisionOpen(true)}
                >
                  Вынести решение
                </button>
              </>
            ) : (
              <p className="organizer-muted">
                Доступно после передачи актуальной версии на проверку.
              </p>
            )}
          </section>
        </aside>
      </div>
      {assignmentOpen && latest && (
        <AssignReviewersDialog
          key={`${item.id}-${latest.number}`}
          item={item}
          version={latest.number}
          allItems={items}
          onClose={() => setAssignmentOpen(false)}
          onSaved={(next) => {
            onUpdated(next);
            setAssignmentOpen(false);
          }}
        />
      )}
      {decisionOpen && latest && (
        <DecisionDialog
          item={item}
          version={latest.number}
          onClose={() => setDecisionOpen(false)}
          onSaved={(next) => {
            onUpdated(next);
            setDecisionOpen(false);
            navigate(`/admin/${encodeURIComponent(next.id)}`, {
              replace: true,
            });
          }}
        />
      )}
    </>
  );
}

function AssignReviewersDialog({
  item,
  version,
  allItems,
  onClose,
  onSaved,
}: {
  item: OrganizerSubmission;
  version: number;
  allItems: OrganizerSubmission[];
  onClose: () => void;
  onSaved: (item: OrganizerSubmission) => void;
}) {
  const [directory, setDirectory] = useState<ReviewerDirectoryItem[]>([]);
  const [selected, setSelected] = useState<string[]>(
    item.reviewers
      .filter((entry) => entry.version === version)
      .map((entry) => entry.reviewerId),
  );
  const [query, setQuery] = useState("");
  const [dueAt, setDueAt] = useState(() => {
    const existing = item.reviewers.find(
      (entry) => entry.version === version,
    )?.dueAt;
    const date = existing
      ? new Date(existing)
      : new Date("2026-12-10T20:00:00");
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 16);
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    void organizerApi.reviewers().then(setDirectory);
  }, []);
  const visible = directory.filter((reviewer) =>
    `${reviewer.name} ${reviewer.sections.join(" ")}`
      .toLocaleLowerCase("ru")
      .includes(query.trim().toLocaleLowerCase("ru")),
  );
  const workload = (reviewerId: string) =>
    allItems.reduce(
      (sum, entry) =>
        sum +
        entry.reviewers.filter(
          (assignment) =>
            assignment.reviewerId === reviewerId &&
            !entry.reviews.some(
              (review) =>
                review.reviewerId === reviewerId &&
                review.version === assignment.version,
            ),
        ).length,
      0,
    );

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const next = await organizerApi.assignReviewers(
        item.id,
        version,
        selected,
        new Date(dueAt).toISOString(),
      );
      onSaved(next);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Не удалось сохранить назначения.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="organizer-modal-backdrop">
      <section
        className="organizer-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="assign-title"
      >
        <div className="organizer-dialog-head">
          <div>
            <h2 id="assign-title">Назначить рецензентов</h2>
            <p>
              Заявка № {item.number} · версия v{version}
            </p>
          </div>
          <button
            type="button"
            className="organizer-close"
            aria-label="Закрыть"
            onClick={onClose}
          >
            ×
          </button>
        </div>
        <form onSubmit={(event) => void save(event)}>
          <label className="organizer-dialog-search">
            Поиск по имени или секции
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Например, экология"
            />
          </label>
          <div className="reviewer-directory">
            {visible.map((reviewer) => {
              const compatible = reviewer.sections.includes(item.section);
              return (
                <label className="reviewer-directory-row" key={reviewer.id}>
                  <input
                    type="checkbox"
                    checked={selected.includes(reviewer.id)}
                    onChange={(event) =>
                      setSelected((current) =>
                        event.target.checked
                          ? [...current, reviewer.id]
                          : current.filter((id) => id !== reviewer.id),
                      )
                    }
                  />
                  <span>
                    <strong>{reviewer.name}</strong>
                    <small>Компетенции: {reviewer.sections.join(", ")}</small>
                    <small>
                      Активных назначений: {workload(reviewer.id)} ·{" "}
                      {compatible ? "Подходит секции" : "Другая специализация"}
                    </small>
                  </span>
                </label>
              );
            })}
          </div>
          <label className="organizer-deadline-field">
            Срок проверки
            <input
              type="datetime-local"
              required
              value={dueAt}
              onChange={(event) => setDueAt(event.target.value)}
            />
          </label>
          {error && (
            <p className="organizer-form-error" role="alert">
              {error}
            </p>
          )}
          <div className="organizer-dialog-actions">
            <button type="button" className="button outline" onClick={onClose}>
              Отмена
            </button>
            <button type="submit" className="button primary" disabled={busy}>
              {busy ? "Сохраняем…" : "Сохранить назначения"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function DecisionDialog({
  item,
  version,
  onClose,
  onSaved,
}: {
  item: OrganizerSubmission;
  version: number;
  onClose: () => void;
  onSaved: (item: OrganizerSubmission) => void;
}) {
  const [status, setStatus] = useState<DecisionInput["status"] | "">("");
  const [comment, setComment] = useState("");
  const [correctionDate, setCorrectionDate] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!status) return setError("Выберите итоговое решение.");
    if (!comment.trim()) return setError("Добавьте комментарий для автора.");
    if (status === "revision_required" && !correctionDate)
      return setError("Укажите срок исправлений.");
    setConfirming(true);
  }

  async function confirm() {
    if (!status) return;
    setBusy(true);
    setError("");
    try {
      const correctionDeadline =
        status === "revision_required"
          ? new Date(`${correctionDate}T23:59:59`).toISOString()
          : undefined;
      const next = await organizerApi.decide(item.id, {
        version,
        status,
        comment,
        correctionDeadline,
      });
      onSaved(next);
    } catch (reason) {
      setConfirming(false);
      setError(
        reason instanceof Error
          ? reason.message
          : "Не удалось сохранить решение.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="organizer-modal-backdrop">
      <section
        className="organizer-dialog organizer-decision-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="decision-title"
      >
        <div className="organizer-dialog-head">
          <div>
            <h2 id="decision-title">Решение по версии v{version}</h2>
            <p>
              Заявка № {item.number} · {item.title}
            </p>
          </div>
          <button
            type="button"
            className="organizer-close"
            aria-label="Закрыть"
            onClick={onClose}
          >
            ×
          </button>
        </div>
        <form onSubmit={submit}>
          <fieldset className="organizer-decision-options">
            <legend>Итог организатора</legend>
            <label>
              <input
                type="radio"
                name="decision"
                checked={status === "accepted"}
                onChange={() => setStatus("accepted")}
              />
              <span>
                <strong>Принять</strong>
                <small>Опубликовать работу в реестре.</small>
              </span>
            </label>
            <label>
              <input
                type="radio"
                name="decision"
                checked={status === "revision_required"}
                onChange={() => setStatus("revision_required")}
              />
              <span>
                <strong>Вернуть на доработку</strong>
                <small>Открыть участнику загрузку следующей версии.</small>
              </span>
            </label>
            <label>
              <input
                type="radio"
                name="decision"
                checked={status === "rejected"}
                onChange={() => setStatus("rejected")}
              />
              <span>
                <strong>Отклонить</strong>
                <small>Завершить рассмотрение заявки.</small>
              </span>
            </label>
          </fieldset>
          {status === "revision_required" && (
            <label className="organizer-deadline-field">
              Срок исправлений
              <input
                type="date"
                required
                value={correctionDate}
                onChange={(event) => setCorrectionDate(event.target.value)}
              />
            </label>
          )}
          <label className="organizer-dialog-search">
            Комментарий автору
            <textarea
              rows={5}
              required
              maxLength={2000}
              value={comment}
              onChange={(event) => setComment(event.target.value)}
              placeholder="Объясните решение и следующие шаги"
            />
          </label>
          {error && (
            <p className="organizer-form-error" role="alert">
              {error}
            </p>
          )}
          <div className="organizer-dialog-actions">
            <button type="button" className="button outline" onClick={onClose}>
              Отмена
            </button>
            <button type="submit" className="button primary">
              Продолжить
            </button>
          </div>
        </form>
        {confirming && (
          <div className="organizer-confirm-shade">
            <section
              className="organizer-confirm"
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="decision-confirm-title"
            >
              <h3 id="decision-confirm-title">Подтвердить решение?</h3>
              <p>
                Решение по версии v{version} изменит статус заявки и будет
                показано участнику.{" "}
                {status === "accepted"
                  ? "Работа появится в публичном реестре."
                  : status === "revision_required"
                    ? `Новая версия ожидается до ${new Date(`${correctionDate}T12:00:00`).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" })}.`
                    : "Повторная подача этой заявки будет закрыта."}
              </p>
              <div className="organizer-dialog-actions">
                <button
                  type="button"
                  className="button outline"
                  disabled={busy}
                  onClick={() => setConfirming(false)}
                >
                  Вернуться
                </button>
                <button
                  type="button"
                  className="button primary"
                  disabled={busy}
                  onClick={() => void confirm()}
                >
                  {busy ? "Сохраняем…" : "Подтвердить решение"}
                </button>
              </div>
            </section>
          </div>
        )}
      </section>
    </div>
  );
}
