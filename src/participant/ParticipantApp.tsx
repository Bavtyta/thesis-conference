import {
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  Link,
  Navigate,
  Route,
  Routes,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { useAuth } from "../auth/useAuth";
import { DEMO_CONFIG } from "../submissions/demoConfig";
import { getSubmissionFile } from "../submissions/fileStore";
import {
  demoSubmissionsService,
  formatDate,
  statusLabel,
} from "../submissions/demoSubmissionService";
import type {
  Submission,
  SubmissionDraft,
  SubmissionStatus,
} from "../submissions/model";

const sections = ["Информатика", "Инженерия", "Экономика", "Экология"];

function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? "")
    .join("")
    .toLocaleUpperCase("ru");
}

function ParticipantHeader() {
  const { user, logout } = useAuth();
  if (!user) return null;
  return (
    <header className="participant-header">
      <Link to="/" className="participant-logo">
        НАУКА / 2027
      </Link>
      <nav aria-label="Кабинет участника">
        <Link to="/participant" className="active">
          Мои заявки
        </Link>
        <Link to="/reports">Принятые доклады</Link>
      </nav>
      <div className="participant-user">
        <span className="participant-avatar" aria-hidden="true">
          {initials(user.name)}
        </span>
        <span className="participant-user-name">{user.name}</span>
        <button type="button" className="participant-logout" onClick={logout}>
          Выйти
        </button>
      </div>
    </header>
  );
}

export function ParticipantApp() {
  return (
    <>
      <ParticipantHeader />
      <Routes>
        <Route index element={<Cabinet />} />
        <Route path="new" element={<SubmissionWizard />} />
        <Route path="*" element={<Navigate to="/participant" replace />} />
      </Routes>
    </>
  );
}

function useParticipantSubmissions() {
  const { user } = useAuth();
  const [items, setItems] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const participantId = user?.id;

  async function reload() {
    if (!user) return;
    setLoading(true);
    try {
      setItems(await demoSubmissionsService.list(user.id));
      setError("");
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Не удалось загрузить заявки.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!participantId) return;
    let cancelled = false;
    void demoSubmissionsService
      .list(participantId)
      .then((next) => {
        if (!cancelled) setItems(next);
      })
      .catch((reason: unknown) => {
        if (!cancelled)
          setError(
            reason instanceof Error
              ? reason.message
              : "Не удалось загрузить заявки.",
          );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [participantId]);
  return { items, setItems, loading, error, reload, user };
}

function statusClass(status: SubmissionStatus) {
  return "submission-status status-" + status;
}

function StatusBadge({ status }: { status: SubmissionStatus }) {
  return (
    <span className={statusClass(status)}>
      <i aria-hidden="true" />
      {statusLabel(status)}
    </span>
  );
}

function Cabinet() {
  const { items, setItems, loading, error, reload, user } =
    useParticipantSubmissions();
  const [selectedId, setSelectedId] = useState("");
  const selected = items.find((item) => item.id === selectedId) ?? items[0];
  if (loading)
    return (
      <main className="participant-page">
        <p role="status">Загружаем заявки…</p>
      </main>
    );
  if (error)
    return (
      <main className="participant-page">
        <div className="submission-error" role="alert">
          {error}
          <button onClick={() => void reload()}>Повторить</button>
        </div>
      </main>
    );
  if (!user) return null;

  return (
    <main className="participant-page">
      {items.length === 0 ? (
        <EmptyCabinet />
      ) : (
        <div className="cabinet-layout">
          <section
            className="submission-list"
            aria-labelledby="submissions-title"
          >
            <div className="submission-list-heading">
              <h1 id="submissions-title">Мои заявки</h1>
              <span>
                {items.length} {items.length === 1 ? "заявка" : "заявок"}
              </span>
            </div>
            <Link
              className="button primary new-submission-button"
              to="/participant/new"
            >
              + Подать заявку
            </Link>
            <div className="submission-list-items">
              {items.map((item) => (
                <button
                  type="button"
                  key={item.id}
                  className={
                    "submission-list-card" +
                    (item.id === selectedId ? " selected" : "")
                  }
                  onClick={() => setSelectedId(item.id)}
                  aria-pressed={item.id === selectedId}
                >
                  <span className="submission-card-meta">
                    {item.number ? "№ " + item.number : "Без номера"} ·{" "}
                    {item.section || "Секция не выбрана"}
                  </span>
                  <strong>{item.title || "Новый черновик"}</strong>
                  <span className="submission-card-bottom">
                    <StatusBadge status={item.status} />
                    {item.status === "draft" ? (
                      <span className="submission-card-action">Продолжить</span>
                    ) : item.status === "revision_required" ? (
                      <span className="submission-card-action">
                        Замечания · {item.versions.at(-1)?.comments.length ?? 0}
                      </span>
                    ) : (
                      <span className="submission-card-date">
                        {item.updatedAt.slice(8, 10)} декабря
                      </span>
                    )}
                  </span>
                </button>
              ))}
            </div>
          </section>
          <section className="submission-detail" aria-live="polite">
            {selected ? (
              <SubmissionDetail
                item={selected}
                onUpdated={reload}
                onDeleted={(id) =>
                  setItems((current) =>
                    current.filter((entry) => entry.id !== id),
                  )
                }
              />
            ) : (
              <p>Выберите заявку, чтобы открыть подробности.</p>
            )}
          </section>
        </div>
      )}
    </main>
  );
}

function EmptyCabinet() {
  return (
    <section className="empty-cabinet">
      <span className="empty-illustration" aria-hidden="true">
        ＋
      </span>
      <h1>Мои заявки</h1>
      <p>
        Здесь появятся ваши черновики и работы, отправленные на рассмотрение.
      </p>
      <Link className="button primary" to="/participant/new">
        Подать заявку
      </Link>
    </section>
  );
}

function SubmissionDetail({
  item,
  onUpdated,
  onDeleted,
}: {
  item: Submission;
  onUpdated: () => void;
  onDeleted: (id: string) => void;
}) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [versionDialog, setVersionDialog] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function deleteDraft() {
    if (
      !user ||
      !window.confirm("Удалить этот черновик? Это действие нельзя отменить.")
    )
      return;
    setBusy(true);
    try {
      await demoSubmissionsService.deleteDraft(user.id, item.id);
      onDeleted(item.id);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Не удалось удалить черновик.",
      );
    } finally {
      setBusy(false);
    }
  }

  const latestVersion = item.versions.at(-1);
  const completed = [
    Boolean(item.title && item.section && item.abstract),
    Boolean(item.authors[0]?.name && item.contactEmail),
    Boolean(item.draftFileName || item.versions.length),
  ].filter(Boolean).length;

  return (
    <article className="submission-detail-content">
      <div className="submission-detail-topline">
        <span>
          {item.status === "draft" ? "Черновик" : "Заявка № " + item.number} ·{" "}
          {item.section}
        </span>
        <StatusBadge status={item.status} />
      </div>
      <h2>{item.title || "Новая заявка"}</h2>
      <p className="submission-saved">Сохранено {formatDate(item.updatedAt)}</p>

      {item.status === "draft" ? (
        <>
          <div className="submission-callout draft-callout">
            <strong>
              Отправьте заявку до{" "}
              {item.deadline ?? DEMO_CONFIG.submissionDeadline}
            </strong>
            <span>
              Черновик видите только вы. Рецензенты получат работу после
              отправки.
            </span>
          </div>
          <div className="completed-heading">
            <h3>Что уже заполнено</h3>
            <span>{completed} из 3 шагов</span>
          </div>
          <div className="completed-steps">
            <StepSummary
              step={1}
              done={completed > 0}
              title="О докладе"
              description={item.title || "Название, секция и аннотация"}
              action={
                <button
                  onClick={() =>
                    navigate("/participant/new?draft=" + item.id + "&step=1")
                  }
                >
                  Изменить
                </button>
              }
            />
            <StepSummary
              step={2}
              done={completed > 1}
              title="Авторы"
              description={item.authors[0]?.name || "Сведения об авторах"}
              action={
                <button
                  onClick={() =>
                    navigate("/participant/new?draft=" + item.id + "&step=2")
                  }
                >
                  Изменить
                </button>
              }
            />
            <StepSummary
              step={3}
              done={completed > 2}
              title="Файл"
              description={item.draftFileName || "Тезисы ещё не загружены"}
              action={
                <button
                  onClick={() =>
                    navigate("/participant/new?draft=" + item.id + "&step=3")
                  }
                >
                  {item.draftFileName ? "Заменить" : "Загрузить"}
                </button>
              }
            />
          </div>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <div className="draft-actions">
            <button
              className="button primary"
              onClick={() =>
                navigate(
                  "/participant/new?draft=" + item.id + "&step=" + item.step,
                )
              }
            >
              Продолжить заполнение
            </button>
            <button
              className="text-danger"
              disabled={busy}
              onClick={() => void deleteDraft()}
            >
              Удалить черновик
            </button>
          </div>
        </>
      ) : (
        <>
          <div
            className={
              "submission-callout status-callout callout-" + item.status
            }
          >
            <strong>{statusHeadline(item.status)}</strong>
            <span>{statusDescription(item)}</span>
          </div>
          {item.organizerDecision && (
            <section
              className="participant-organizer-decision"
              aria-labelledby="organizer-decision-title"
            >
              <h3 id="organizer-decision-title">
                Решение организатора по версии v{item.organizerDecision.version}
              </h3>
              <p>{item.organizerDecision.comment}</p>
              {item.organizerDecision.correctionDeadline && (
                <strong>
                  Срок исправлений до{" "}
                  {item.organizerDecision.correctionDeadline}
                </strong>
              )}
            </section>
          )}
          {item.status === "revision_required" && (
            <section
              className="review-comments"
              aria-labelledby="comments-title"
            >
              <div className="comments-heading">
                <div>
                  <h3 id="comments-title">Что нужно поправить</h3>
                  <span>Замечания к версии v{latestVersion?.number ?? 1}</span>
                </div>
                {item.deadline && <strong>Срок до {item.deadline}</strong>}
              </div>
              <ul>
                {(latestVersion?.comments.length
                  ? latestVersion.comments
                  : ["Организатор ожидает обновлённую версию тезисов."]
                ).map((comment, index) => (
                  <li key={index}>{comment}</li>
                ))}
              </ul>
              <button
                className="button primary"
                onClick={() => setVersionDialog(true)}
              >
                Загрузить новую версию
              </button>
            </section>
          )}
          <ProgressTrack status={item.status} />
          <div className="detail-columns">
            <section className="version-history">
              <h3>Версии и замечания</h3>
              {item.versions.map((version) => (
                <article className="version-card" key={version.number}>
                  <div className="version-card-heading">
                    <strong>Версия v{version.number}</strong>
                    <time>{formatDate(version.uploadedAt)}</time>
                  </div>
                  {user && (
                    <VersionFile
                      userId={user.id}
                      submissionId={item.id}
                      version={version.number}
                      fileName={version.fileName}
                    />
                  )}
                  {version.changeDescription && (
                    <p>{version.changeDescription}</p>
                  )}
                  {version.comments.length > 0 && (
                    <ul>
                      {version.comments.map((comment) => (
                        <li key={comment}>{comment}</li>
                      ))}
                    </ul>
                  )}
                </article>
              ))}
            </section>
            <section className="submission-timeline">
              <h3>События</h3>
              <ol>
                {item.events
                  .slice()
                  .reverse()
                  .map((event, index) => (
                    <li key={event.date + event.title + index}>
                      <time>{formatDate(event.date)}</time>
                      <strong>{event.title}</strong>
                      {event.detail && <span>{event.detail}</span>}
                    </li>
                  ))}
              </ol>
            </section>
          </div>
          <section className="submission-facts">
            <h3>О докладе и авторах</h3>
            <dl>
              <div>
                <dt>Авторы</dt>
                <dd>
                  {item.authors
                    .map((author) => author.name + " · " + author.organization)
                    .join("; ")}
                </dd>
              </div>
              <div>
                <dt>Email для связи</dt>
                <dd>{item.contactEmail}</dd>
              </div>
              <div>
                <dt>Аннотация</dt>
                <dd>{item.abstract}</dd>
              </div>
            </dl>
          </section>
        </>
      )}
      {versionDialog && (
        <UploadVersionDialog
          item={item}
          onClose={() => setVersionDialog(false)}
          onSaved={() => {
            setVersionDialog(false);
            onUpdated();
          }}
        />
      )}
    </article>
  );
}

function VersionFile({
  userId,
  submissionId,
  version,
  fileName,
}: {
  userId: string;
  submissionId: string;
  version: number;
  fileName: string;
}) {
  const [available, setAvailable] = useState(false);

  useEffect(() => {
    let active = true;
    void getSubmissionFile(userId, submissionId, version)
      .then((file) => {
        if (active) setAvailable(Boolean(file));
      })
      .catch(() => {
        if (active) setAvailable(false);
      });
    return () => {
      active = false;
    };
  }, [userId, submissionId, version]);

  async function download() {
    const file = await getSubmissionFile(userId, submissionId, version);
    if (!file) return;
    const url = URL.createObjectURL(file);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = fileName;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return available ? (
    <button
      type="button"
      className="version-file version-file-download"
      onClick={() => void download()}
    >
      ▤ Скачать {fileName}
    </button>
  ) : (
    <span className="version-file">▤ {fileName}</span>
  );
}

function statusHeadline(status: SubmissionStatus) {
  return {
    draft: "Черновик",
    submitted: "Заявка подана",
    awaiting_decision: "Ожидает решения организатора",
    in_review: "Работа на проверке",
    revision_required: "Требуются правки",
    accepted: "Доклад принят",
    rejected: "Доклад отклонён",
  }[status];
}

function statusDescription(item: Submission) {
  if (item.status === "revision_required")
    return "Загрузите исправленную версию и опишите внесённые изменения.";
  if (item.status === "accepted")
    return "Доклад принят организатором и появится в реестре.";
  if (item.status === "rejected")
    return "Итоговое решение организатора отображается ниже в истории.";
  return "Заявка отправлена. Вы увидите здесь решение и замечания после проверки.";
}

function StepSummary({
  step,
  done,
  title,
  description,
  action,
}: {
  step: number;
  done: boolean;
  title: string;
  description: string;
  action: ReactNode;
}) {
  return (
    <div className="step-summary">
      <span className={"step-summary-icon" + (done ? " done" : "")}>
        {done ? "✓" : step}
      </span>
      <div>
        <strong>{title}</strong>
        <span>{description}</span>
      </div>
      {action}
    </div>
  );
}

function ProgressTrack({ status }: { status: SubmissionStatus }) {
  const current =
    status === "submitted"
      ? 1
      : status === "accepted" ||
          status === "rejected" ||
          status === "awaiting_decision"
        ? 4
        : status === "revision_required"
          ? 3
          : 2;
  const labels = ["Подана", "Проверка", "Правки", "Решение"];
  return (
    <div className="submission-progress" aria-label="Этапы рассмотрения">
      <div className="progress-line">
        <span style={{ width: (current - 1) * 33.333 + "%" }} />
      </div>
      {labels.map((label, index) => (
        <div
          className={
            "progress-step" + (index + 1 <= current ? " complete" : "")
          }
          key={label}
        >
          <span>{index + 1 < current ? "✓" : index + 1}</span>
          <small>{label}</small>
        </div>
      ))}
    </div>
  );
}

function validateFile(file: File) {
  const name = file.name.toLocaleLowerCase("en");
  if (
    !DEMO_CONFIG.allowedExtensions.some((extension) => name.endsWith(extension))
  )
    return "Поддерживаются только файлы .docx и .pdf.";
  if (file.size > DEMO_CONFIG.maxFileBytes)
    return "Размер файла не должен превышать 10 МБ.";
  if (file.size === 0) return "Файл пустой. Выберите другой документ.";
  return "";
}

function UploadVersionDialog({
  item,
  onClose,
  onSaved,
}: {
  item: Submission;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { user } = useAuth();
  const [file, setFile] = useState<File | null>(null);
  const [changeDescription, setChangeDescription] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || busy) return;
    if (!file) return setError("Выберите исправленный файл.");
    const invalid = validateFile(file);
    if (invalid) return setError(invalid);
    if (!changeDescription.trim())
      return setError("Опишите внесённые изменения.");
    setBusy(true);
    setError("");
    try {
      await demoSubmissionsService.addVersion(user.id, item.id, {
        file,
        changeDescription,
      });
      onSaved();
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Не удалось отправить новую версию.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <section
        className="submission-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="version-dialog-title"
      >
        <button className="modal-close" aria-label="Закрыть" onClick={onClose}>
          ×
        </button>
        <span className="eyebrow">Заявка № {item.number}</span>
        <h2 id="version-dialog-title">Отправить новую версию</h2>
        <p>
          Текущая версия v{item.versions.at(-1)?.number ?? 1} сохранится в
          истории вместе с замечаниями.
        </p>
        <form onSubmit={(event) => void submit(event)}>
          <label className="file-picker">
            Исправленный файл
            <input
              type="file"
              accept=".docx,.pdf,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={(event) => {
                const next = event.currentTarget.files?.[0] ?? null;
                setFile(next);
                setError(next ? validateFile(next) : "");
              }}
            />
          </label>
          {file && (
            <span className="selected-file">
              {file.name} · {(file.size / 1024 / 1024).toFixed(2)} МБ
            </span>
          )}
          <label>
            Что изменилось?
            <textarea
              required
              maxLength={1000}
              value={changeDescription}
              onChange={(event) => setChangeDescription(event.target.value)}
            />
          </label>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <div className="modal-actions">
            <button type="button" className="button outline" onClick={onClose}>
              Отмена
            </button>
            <button className="button primary" disabled={busy}>
              {busy ? "Отправляем…" : "Отправить новую версию"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
function SubmissionWizard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [search] = useSearchParams();
  const [draftId] = useState(() => search.get("draft") ?? crypto.randomUUID());
  const requestedStep = Number(search.get("step"));
  const [step, setStep] = useState<1 | 2 | 3>(
    requestedStep === 2 || requestedStep === 3 ? requestedStep : 1,
  );
  const [draft, setDraft] = useState<SubmissionDraft>({
    id: draftId,
    title: "",
    section: "",
    abstract: "",
    authors: [{ name: "", organization: "" }],
    contactEmail: "",
    step: 1,
  });
  const [file, setFile] = useState<File | null>(null);
  const [initialized, setInitialized] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [leaveDialog, setLeaveDialog] = useState(false);
  const [submitted, setSubmitted] = useState<Submission | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    void (async () => {
      try {
        const existing = await demoSubmissionsService.get(user.id, draftId);
        if (!existing) {
          if (!cancelled) setInitialized(true);
          return;
        }
        if (existing.status !== "draft") {
          navigate("/participant/" + existing.id, { replace: true });
          return;
        }
        const storedFile = existing.draftFileName
          ? await getSubmissionFile(user.id, existing.id, 0)
          : undefined;
        if (cancelled) return;
        setDraft({
          id: existing.id,
          title: existing.title,
          section: existing.section,
          abstract: existing.abstract,
          authors: existing.authors.length
            ? existing.authors
            : [{ name: "", organization: "" }],
          contactEmail: existing.contactEmail,
          step: existing.step,
        });
        if (storedFile && existing.draftFileName)
          setFile(
            new File([storedFile], existing.draftFileName, {
              type: storedFile.type,
            }),
          );
        if (requestedStep !== 1 && requestedStep !== 2 && requestedStep !== 3)
          setStep(existing.step);
        setInitialized(true);
      } catch (reason) {
        if (!cancelled) {
          setError(
            reason instanceof Error
              ? reason.message
              : "Не удалось открыть черновик.",
          );
          setInitialized(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user, navigate, requestedStep, draftId]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  if (!user) return null;
  const participantId = user.id;
  if (submitted) return <SubmissionSuccess item={submitted} />;
  if (!initialized)
    return (
      <main className="wizard-page">
        <p role="status">Открываем форму…</p>
      </main>
    );

  function update(patch: Partial<SubmissionDraft>) {
    setDraft((current) => ({ ...current, ...patch }));
    setDirty(true);
  }

  function currentDraft(nextStep: 1 | 2 | 3): SubmissionDraft {
    return { ...draft, step: nextStep, draftFile: file ?? undefined };
  }

  async function saveDraftAndReturn() {
    setBusy(true);
    setError("");
    try {
      await demoSubmissionsService.saveDraft(participantId, currentDraft(step));
      setDirty(false);
      navigate("/participant");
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

  async function advance(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (step === 1) {
      if (!draft.title.trim() || !draft.section || !draft.abstract.trim()) {
        setError("Заполните название, секцию и аннотацию.");
        return;
      }
      setBusy(true);
      setError("");
      try {
        const next = currentDraft(2);
        await demoSubmissionsService.saveDraft(participantId, next);
        setDraft(next);
        setStep(2);
        setDirty(false);
      } catch (reason) {
        setError(
          reason instanceof Error
            ? reason.message
            : "Не удалось сохранить шаг.",
        );
      } finally {
        setBusy(false);
      }
      return;
    }
    if (step === 2) {
      const authorsValid =
        draft.authors.length > 0 &&
        draft.authors.every(
          (author) => author.name.trim() && author.organization.trim(),
        );
      if (
        !authorsValid ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.contactEmail.trim())
      ) {
        setError(
          "Заполните сведения обо всех авторах и укажите контактный email.",
        );
        return;
      }
      setBusy(true);
      setError("");
      try {
        const next = currentDraft(3);
        await demoSubmissionsService.saveDraft(participantId, next);
        setDraft(next);
        setStep(3);
        setDirty(false);
      } catch (reason) {
        setError(
          reason instanceof Error
            ? reason.message
            : "Не удалось сохранить шаг.",
        );
      } finally {
        setBusy(false);
      }
      return;
    }
    if (!DEMO_CONFIG.submissionOpen) return setError("Приём заявок закрыт.");
    if (!file) return setError("Загрузите файл тезисов.");
    const invalid = validateFile(file);
    if (invalid) return setError(invalid);
    setBusy(true);
    setError("");
    try {
      const item = await demoSubmissionsService.submit(
        participantId,
        currentDraft(3),
        file,
      );
      setDirty(false);
      setSubmitted(item);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Не удалось отправить заявку.",
      );
    } finally {
      setBusy(false);
    }
  }

  function cancel() {
    if (dirty) setLeaveDialog(true);
    else navigate("/participant");
  }

  function chooseFile(next: File | null) {
    setFile(next);
    setDirty(true);
    setError(next ? validateFile(next) : "");
  }

  const dropFile = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    chooseFile(event.dataTransfer.files[0] ?? null);
  };

  return (
    <main className="wizard-page">
      <Link className="wizard-back-link" to="/participant">
        ← Мои заявки
      </Link>
      <h1>Новая заявка</h1>
      <StepNavigation
        step={step}
        onChange={(next) => {
          if (next < step) setStep(next);
        }}
      />
      <section className="wizard-card">
        <form onSubmit={(event) => void advance(event)} noValidate>
          {step === 1 && (
            <div className="wizard-step-content">
              <h2>Расскажите о докладе</h2>
              <p>
                Эти сведения увидят рецензенты, а после принятия и посетители
                сайта.
              </p>
              <label>
                Название доклада
                <input
                  required
                  maxLength={200}
                  placeholder="Введите название"
                  value={draft.title}
                  onChange={(event) => update({ title: event.target.value })}
                />
              </label>
              <label>
                Секция
                <select
                  required
                  value={draft.section}
                  onChange={(event) => update({ section: event.target.value })}
                >
                  <option value="">Выберите секцию</option>
                  {sections.map((section) => (
                    <option key={section}>{section}</option>
                  ))}
                </select>
              </label>
              <label>
                Краткая аннотация
                <textarea
                  required
                  maxLength={600}
                  placeholder="2–3 предложения о цели и результатах"
                  value={draft.abstract}
                  onChange={(event) => update({ abstract: event.target.value })}
                />
              </label>
              <span className="character-count">
                {draft.abstract.length} / 600
              </span>
            </div>
          )}
          {step === 2 && (
            <div className="wizard-step-content">
              <h2>Кто авторы</h2>
              <p>
                Первым укажите ответственного автора: на его email придут
                письма.
              </p>
              <div className="authors-fields">
                {draft.authors.map((author, index) => (
                  <div className="author-row" key={index}>
                    <label>
                      Автор {index + 1}
                      <input
                        required
                        placeholder="Имя и фамилия"
                        value={author.name}
                        onChange={(event) =>
                          update({
                            authors: draft.authors.map((item, i) =>
                              i === index
                                ? { ...item, name: event.target.value }
                                : item,
                            ),
                          })
                        }
                      />
                    </label>
                    <label>
                      Организация
                      <input
                        required
                        placeholder="Университет или институт"
                        value={author.organization}
                        onChange={(event) =>
                          update({
                            authors: draft.authors.map((item, i) =>
                              i === index
                                ? { ...item, organization: event.target.value }
                                : item,
                            ),
                          })
                        }
                      />
                    </label>
                    {index > 0 && (
                      <button
                        className="remove-author"
                        type="button"
                        onClick={() =>
                          update({
                            authors: draft.authors.filter(
                              (_, i) => i !== index,
                            ),
                          })
                        }
                      >
                        Удалить
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <button
                className="add-author"
                type="button"
                onClick={() =>
                  update({
                    authors: [...draft.authors, { name: "", organization: "" }],
                  })
                }
              >
                + Добавить соавтора
              </button>
              <label>
                Email для связи
                <input
                  required
                  type="email"
                  placeholder="name@example.com"
                  value={draft.contactEmail}
                  onChange={(event) =>
                    update({ contactEmail: event.target.value })
                  }
                />
              </label>
              <small>Сюда придут замечания и решение.</small>
            </div>
          )}
          {step === 3 && (
            <div className="wizard-step-content">
              <div className="upload-title-row">
                <div>
                  <h2>Загрузите тезисы</h2>
                  <p>Один файл в формате .docx или .pdf, до 10 МБ.</p>
                </div>
                <a href="/template-theses.docx" download>
                  ▤ Скачать шаблон
                </a>
              </div>
              <div
                className="file-dropzone"
                onDragOver={(event) => event.preventDefault()}
                onDrop={dropFile}
              >
                {file ? (
                  <div className="file-selected">
                    <span className="file-selected-icon">▤</span>
                    <strong>{file.name}</strong>
                    <small>{(file.size / 1024 / 1024).toFixed(2)} МБ</small>
                    <button
                      type="button"
                      className="text-link"
                      onClick={() => fileInput.current?.click()}
                    >
                      Заменить файл
                    </button>
                  </div>
                ) : (
                  <>
                    <span className="upload-icon" aria-hidden="true">
                      ↑
                    </span>
                    <strong>Перетащите файл сюда</strong>
                    <span>.docx или .pdf, до 10 МБ</span>
                    <button
                      type="button"
                      className="button outline"
                      onClick={() => fileInput.current?.click()}
                    >
                      Выбрать файл
                    </button>
                  </>
                )}
                <input
                  ref={fileInput}
                  className="file-input"
                  type="file"
                  accept=".docx,.pdf,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  onChange={(event) =>
                    chooseFile(event.currentTarget.files?.[0] ?? null)
                  }
                />
              </div>
              {file && error && (
                <p className="form-error" role="alert">
                  {error}
                </p>
              )}
              {!DEMO_CONFIG.submissionOpen && (
                <p className="submission-callout callout-rejected">
                  Приём заявок закрыт.
                </p>
              )}
            </div>
          )}
          {error && !(step === 3 && file) && (
            <p className="form-error wizard-error" role="alert">
              {error}
            </p>
          )}
          <div className="wizard-actions">
            <button
              className="button outline"
              type="button"
              onClick={step === 1 ? cancel : () => setStep((step - 1) as 1 | 2)}
            >
              {" "}
              {step === 1 ? "Отмена" : "← Назад"}
            </button>
            <button
              className="button blue-outline"
              type="button"
              disabled={busy}
              onClick={() => void saveDraftAndReturn()}
            >
              Сохранить черновик
            </button>
            <button
              className="button primary"
              disabled={
                busy ||
                (step === 3 &&
                  (!file ||
                    Boolean(validateFile(file)) ||
                    !DEMO_CONFIG.submissionOpen))
              }
            >
              {busy
                ? "Сохраняем…"
                : step === 1
                  ? "Далее: авторы →"
                  : step === 2
                    ? "Далее: файл →"
                    : "Отправить заявку"}
            </button>
          </div>
        </form>
      </section>
      <p className="wizard-step-count">Шаг {step} из 3</p>

      {leaveDialog && (
        <div className="modal-backdrop" role="presentation">
          <section
            className="submission-modal leave-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="leave-title"
          >
            <h2 id="leave-title">Сохранить черновик?</h2>
            <p>
              В форме есть несохранённые изменения. Сохраните их, чтобы
              продолжить позже.
            </p>
            <div className="modal-actions">
              <button
                className="button outline"
                onClick={() => setLeaveDialog(false)}
              >
                Продолжить заполнение
              </button>
              <button
                className="button ghost-danger"
                onClick={() => {
                  setDirty(false);
                  navigate("/participant");
                }}
              >
                Выйти без сохранения
              </button>
              <button
                className="button primary"
                disabled={busy}
                onClick={() => void saveDraftAndReturn()}
              >
                Сохранить черновик
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}

function StepNavigation({
  step,
  onChange,
}: {
  step: 1 | 2 | 3;
  onChange: (step: 1 | 2 | 3) => void;
}) {
  const labels = ["О докладе", "Авторы", "Файл"] as const;
  return (
    <nav className="wizard-steps" aria-label="Шаги подачи заявки">
      {labels.map((label, index) => {
        const number = (index + 1) as 1 | 2 | 3;
        return (
          <button
            type="button"
            key={label}
            className={
              step === number ? "current" : step > number ? "completed" : ""
            }
            onClick={() => onChange(number)}
            disabled={number > step}
          >
            <span>{step > number ? "✓" : number}</span>
            {label}
          </button>
        );
      })}
    </nav>
  );
}

function SubmissionSuccess({ item }: { item: Submission }) {
  return (
    <main className="submission-success">
      <span className="success-check" aria-hidden="true">
        ✓
      </span>
      <span className="eyebrow">Заявка отправлена</span>
      <h1>Ваши тезисы переданы на проверку</h1>
      <p>
        Номер заявки — <strong>№ {item.number}</strong>. Следить за статусом
        можно в личном кабинете.
      </p>
      <div className="success-summary">
        <strong>{item.title}</strong>
        <span>
          {item.section} · версия v{item.versions.at(-1)?.number ?? 1}
        </span>
        <StatusBadge status={item.status} />
      </div>
      <Link className="button primary" to="/participant">
        Перейти к заявкам
      </Link>
    </main>
  );
}
