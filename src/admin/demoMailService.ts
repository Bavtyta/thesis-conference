export type Mail = {
  id: string;
  date: string;
  subject: string;
  body: string;
  recipients: string[];
  type: "Рассылка" | "Автоматическое";
  status: "Тестовая запись" | "Ошибка";
};
export interface MailService {
  list(): Mail[];
  send(subject: string, body: string, recipients: string[]): Mail;
}
const key = "conference.demo-mail.v1";
export const demoMailService: MailService = {
  list() {
    const entries: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    if (!Array.isArray(entries))
      throw new Error("Не удалось прочитать журнал писем.");
    return entries as Mail[];
  },
  send(subject, body, recipients) {
    const unique = [
      ...new Set(
        recipients.map((email) => email.trim().toLowerCase()).filter(Boolean),
      ),
    ];
    if (!subject.trim() || !body.trim() || !unique.length)
      throw new Error("Заполните тему, текст и получателей.");
    const entry: Mail = {
      id: crypto.randomUUID(),
      date: new Date().toISOString(),
      subject: subject.trim(),
      body: body.trim(),
      recipients: unique,
      type: "Рассылка",
      status: "Тестовая запись",
    };
    localStorage.setItem(key, JSON.stringify([entry, ...this.list()]));
    return entry;
  },
};

export function recordAutomaticMail(
  subject: string,
  body: string,
  recipient: string,
) {
  try {
    const key = "conference.demo-mail.v1";
    const entries: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    if (!Array.isArray(entries)) throw new Error("Invalid journal");
    entries.unshift({
      id: crypto.randomUUID(),
      date: new Date().toISOString(),
      subject,
      body,
      recipients: recipient ? [recipient] : [],
      type: "Автоматическое",
      status: recipient ? "Тестовая запись" : "Ошибка",
    });
    localStorage.setItem(key, JSON.stringify(entries));
  } catch {
    /* The decision remains saved if the journal is unavailable. */
  }
}
