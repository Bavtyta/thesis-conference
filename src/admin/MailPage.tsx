import { useMemo, useState, type FormEvent } from "react";
import type { OrganizerSubmission } from "./model";
import type { SubmissionStatus } from "../submissions/model";
import { demoMailService, type Mail } from "./demoMailService";

const labels: Partial<Record<SubmissionStatus, string>> = {
  submitted: "Подана",
  in_review: "На проверке",
  awaiting_decision: "Ожидает решения",
  revision_required: "Требуются правки",
  accepted: "Приняты",
  rejected: "Отклонены",
};
const readMail = () => demoMailService.list();
export function MailPage({ items }: { items: OrganizerSubmission[] }) {
  const [tab, setTab] = useState<"new" | "history">("new");
  const [selected, setSelected] = useState<SubmissionStatus[]>([]);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [query, setQuery] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [history, setHistory] = useState<Mail[]>(() => {
    try {
      return readMail();
    } catch {
      return [];
    }
  });
  const recipients = useMemo(
    () =>
      [
        ...new Set(
          items
            .filter((item) => selected.includes(item.status))
            .map((item) => item.contactEmail.trim().toLocaleLowerCase())
            .filter(Boolean),
        ),
      ].sort(),
    [items, selected],
  );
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
  function send() {
    try {
      demoMailService.send(subject, body, recipients);
      const next = readMail();
      setHistory(next);
      setConfirm(false);
      setMessage("Рассылка сохранена в журнале. Письма не отправлялись.");
      setSubject("");
      setBody("");
      setSelected([]);
      setTab("history");
    } catch {
      setConfirm(false);
      setError("Не удалось сохранить запись в журнале.");
    }
  }
  return (
    <section className="mail-page">
      <div className="mail-heading">
        <h1>Рассылки</h1>
        <span>Тестовая отправка</span>
      </div>
      <p className="mail-mode">
        Демонстрационный режим: письма не отправляются.
      </p>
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
          onClick={() => {
            try {
              setHistory(readMail());
              setTab("history");
            } catch {
              setError("Не удалось прочитать журнал писем.");
            }
          }}
          aria-pressed={tab === "history"}
        >
          Журнал писем
        </button>
      </div>
      {message && <p role="status">{message}</p>}
      {error && <p role="alert">{error}</p>}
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
              <button type="submit">Отправить рассылку</button>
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
                      <td>{new Date(entry.date).toLocaleString("ru-RU")}</td>
                      <td>
                        <details>
                          <summary>{entry.subject}</summary>
                          <p style={{ whiteSpace: "pre-wrap" }}>{entry.body}</p>
                        </details>
                      </td>
                      <td>{entry.type}</td>
                      <td>{entry.recipients.length}</td>
                      <td>
                        <span
                          className={
                            entry.status === "Ошибка"
                              ? "mail-result error"
                              : "mail-result"
                          }
                        >
                          {entry.status}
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
            <p className="mail-empty">
              Письма не уходят наружу: это тестовая отправка.
            </p>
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
            <p>
              Получателей: {recipients.length}. Будет создана тестовая запись
              без отправки писем.
            </p>
            <strong>{subject}</strong>
            <p style={{ whiteSpace: "pre-wrap" }}>{body}</p>
            <button type="button" onClick={() => setConfirm(false)}>
              Вернуться
            </button>{" "}
            <button type="button" onClick={send}>
              Подтвердить
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
