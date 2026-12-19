import { useState, type FormEvent } from "react";
import type { OrganizerSubmission } from "./model";
import type { SubmissionStatus } from "../submissions/model";
import { useQuery } from "@tanstack/react-query";
import { apiJson, jsonBody } from "../api";

type Mail = {
  id: string;
  created_at: string;
  subject: string;
  message: string;
  type: "bulk" | "automatic";
  recipients: string[];
  delivery_status: "sent" | "pending" | "failed";
  errors: string[];
};
const mailPath = "/organizer/mailings";

const labels: Partial<Record<SubmissionStatus, string>> = {
  submitted: "Подана",
  in_review: "На проверке",
  awaiting_decision: "Ожидает решения",
  revision_required: "Требуются правки",
  accepted: "Приняты",
  rejected: "Отклонены",
};

export function MailPage({ items }: { items: OrganizerSubmission[] }) {
  const [tab, setTab] = useState<"new" | "history">("new");
  const [selected, setSelected] = useState<SubmissionStatus[]>([]);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [query, setQuery] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const statusFilter = selected.map((status) =>
    status === "in_review"
      ? "under_review"
      : status === "revision_required"
        ? "revision"
        : status,
  );
  const preview = useQuery({
    queryKey: ["mail-preview", statusFilter],
    enabled: statusFilter.length > 0,
    queryFn: () =>
      apiJson<{ recipients: string[] }>(
        mailPath + "/preview",
        jsonBody("POST", { status_filter: statusFilter }),
      ),
  });
  const journal = useQuery({
    queryKey: ["mail-journal"],
    enabled: tab === "history",
    queryFn: () => apiJson<Mail[]>(mailPath),
  });
  const history = journal.data ?? [];
  const recipients = preview.data?.recipients ?? [];
  function prepare(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (!subject.trim() || !body.trim()) {
      setError("Заполните тему и текст письма.");
      return;
    }
    if (!recipients.length) {
      setError("Выберите статусы с получателями.");
      return;
    }
    setConfirm(true);
  }
  async function send() {
    if (sending) return;
    setSending(true);
    setError("");
    try {
      const result = await apiJson<{ sent: number; failed: number }>(
        mailPath,
        jsonBody("POST", {
          status_filter: statusFilter,
          subject: subject.trim(),
          message: body.trim(),
        }),
      );
      setConfirm(false);
      setMessage(`Принято SMTP: ${result.sent}. Ошибок: ${result.failed}.`);
      setSubject("");
      setBody("");
      setSelected([]);
      setTab("history");
      void journal.refetch();
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Не удалось отправить рассылку.",
      );
    } finally {
      setSending(false);
    }
  }
  return (
    <section className="mail-page">
      <div className="mail-heading">
        <h1>Рассылки</h1>
      </div>
      <div className="mail-tabs">
        <button
          type="button"
          onClick={() => setTab("new")}
          aria-pressed={tab === "new"}
        >
          Новая рассылка
        </button>
        <button
          type="button"
          onClick={() => setTab("history")}
          aria-pressed={tab === "history"}
        >
          Журнал писем
        </button>
      </div>
      {message && <p role="status">{message}</p>}
      {(error || preview.error?.message || journal.error?.message) && (
        <p role="alert">
          {error || preview.error?.message || journal.error?.message}
        </p>
      )}
      {tab === "new" ? (
        <div className="mail-layout">
          <form onSubmit={prepare} className="mail-form">
            <fieldset>
              <legend>Кому отправить</legend>
              {Object.entries(labels).map(([status, label]) => (
                <label
                  key={status}
                  className={
                    selected.includes(status as SubmissionStatus)
                      ? "selected"
                      : ""
                  }
                >
                  <input
                    type="checkbox"
                    checked={selected.includes(status as SubmissionStatus)}
                    onChange={(event) =>
                      setSelected(
                        event.target.checked
                          ? [...selected, status as SubmissionStatus]
                          : selected.filter((item) => item !== status),
                      )
                    }
                  />{" "}
                  <span>{label}</span>
                  <small>
                    {items.filter((item) => item.status === status).length}
                  </small>
                </label>
              ))}
            </fieldset>
            <label>
              Тема письма
              <input
                required
                maxLength={200}
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
              />
            </label>
            <label>
              Текст письма
              <textarea
                required
                maxLength={10000}
                rows={8}
                value={body}
                onChange={(event) => setBody(event.target.value)}
              />
            </label>
            <div className="mail-actions">
              <strong>Получателей: {recipients.length}</strong>
              <button type="submit" disabled={preview.isFetching || sending}>
                Отправить рассылку
              </button>
            </div>
          </form>
          <aside className="mail-preview">
            <h2>Предпросмотр</h2>
            <div className="mail-preview-content">
              <small>Получателей: {recipients.length}</small>
              <strong>{subject || "Тема письма"}</strong>
              <p style={{ whiteSpace: "pre-wrap" }}>{body || "Текст письма"}</p>
            </div>
          </aside>
        </div>
      ) : (
        <div>
          <label>
            Поиск по теме{" "}
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <div className="mail-history">
            <table>
              <thead>
                <tr>
                  <th>Дата</th>
                  <th>Тема</th>
                  <th>Тип</th>
                  <th>Получатели</th>
                  <th>Результат</th>
                </tr>
              </thead>
              <tbody>
                {history
                  .filter((entry) =>
                    entry.subject
                      .toLocaleLowerCase()
                      .includes(query.toLocaleLowerCase()),
                  )
                  .map((entry) => (
                    <tr key={entry.id}>
                      <td>
                        {new Date(entry.created_at).toLocaleString("ru-RU")}
                      </td>
                      <td>
                        <details>
                          <summary>{entry.subject}</summary>
                          <p style={{ whiteSpace: "pre-wrap" }}>
                            {entry.message}
                          </p>
                        </details>
                      </td>
                      <td>
                        {entry.type === "bulk" ? "Рассылка" : "Автоматическое"}
                      </td>
                      <td>{entry.recipients.length}</td>
                      <td>
                        <span
                          className={
                            entry.delivery_status === "failed"
                              ? "mail-result error"
                              : "mail-result"
                          }
                        >
                          {entry.delivery_status === "sent"
                            ? "Принято SMTP"
                            : entry.delivery_status === "pending"
                              ? "Ожидает"
                              : "Ошибка"}
                        </span>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
            {!history.some((entry) =>
              entry.subject
                .toLocaleLowerCase()
                .includes(query.toLocaleLowerCase()),
            ) && (
              <p className="mail-empty">
                {history.length
                  ? "По вашему запросу писем не найдено."
                  : "В журнале пока нет записей."}
              </p>
            )}
          </div>
        </div>
      )}
      {confirm && (
        <div className="mail-overlay">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="mail-confirm-title"
            className="mail-dialog"
          >
            <h2 id="mail-confirm-title">Подтвердить рассылку?</h2>
            <p>Получателей: {recipients.length}.</p>
            <strong>{subject}</strong>
            <p style={{ whiteSpace: "pre-wrap" }}>{body}</p>
            <button type="button" onClick={() => setConfirm(false)}>
              Вернуться
            </button>{" "}
            <button
              type="button"
              onClick={() => void send()}
              disabled={sending}
            >
              Подтвердить
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
