import { rolePages } from "./auth/rolePages";
import { useEffect, useState } from "react";
import { Link, Route, Routes, useLocation } from "react-router-dom";
import "./App.css";
import { useAuth } from "./auth/useAuth";
import { AuthPage, RoleGuard } from "./auth/AuthPages";
import { ParticipantApp } from "./participant/ParticipantApp";
import { ReviewerApp } from "./reviews/ReviewerApp";
import { OrganizerApp } from "./admin/OrganizerApp";
import { useQuery } from "@tanstack/react-query";
import { apiJson, type RegistrySection } from "./api";

type Section = "Информатика" | "Инженерия" | "Экономика" | "Экология";
type Report = {
  id: number;
  section: string;
  title: string;
  authors: string;
  affiliation: string;
  abstract: string;
};

const sections: { title: Section; description: string }[] = [
  {
    title: "Информатика",
    description: "Искусственный интеллект, программные системы и анализ данных",
  },
  {
    title: "Инженерия",
    description: "Технологии, материалы и производственные процессы",
  },
  {
    title: "Экономика",
    description: "Управление, рынки и новые экономические модели",
  },
  {
    title: "Экология",
    description: "Сохранение окружающей среды и устойчивое развитие",
  },
];
function Header({ active }: { active?: string }) {
  const { user, logout } = useAuth();
  return (
    <header className="header container">
      <Link className="logo" to="/">
        НАУКА / 2027
      </Link>
      <nav aria-label="Основная навигация">
        <Link to="/#about">О конференции</Link>
        <Link to="/#sections">Секции</Link>
        <Link to="/#participation">Участие</Link>
        <Link className={active === "reports" ? "active" : ""} to="/reports">
          Доклады
        </Link>
      </nav>
      <div className="header-actions">
        {user ? (
          <>
            <Link className="button primary" to={rolePages[user.role].path}>
              {rolePages[user.role].title}
            </Link>
            <button className="button outline" onClick={logout}>
              Выйти
            </button>
          </>
        ) : (
          <>
            <Link className="button outline" to="/login">
              Войти
            </Link>
            <Link className="button primary" to="/login">
              Подать тезисы
            </Link>
          </>
        )}
      </div>
    </header>
  );
}
function Footer() {
  return (
    <footer>
      <div className="container footer-inner">
        <div>
          <strong>НАУКА / 2027</strong>
          <p>Научная конференция для молодых исследователей</p>
        </div>
        <div>
          <Link to="/#about">О конференции</Link>
          <Link to="/#sections">Секции</Link>
          <Link to="/reports">Доклады</Link>
        </div>
        <div>
          Вопросы?
          <a href="mailto:conference@example.org">conference@example.org</a>
        </div>
      </div>
    </footer>
  );
}
function Atom() {
  return (
    <div className="atom" aria-hidden="true">
      <div className="orbit a" />
      <div className="orbit b" />
      <div className="orbit c" />
      <div className="core" />
    </div>
  );
}

function Home() {
  const { hash } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);
  return (
    <>
      <Header />
      <main>
        <section className="hero container">
          <div>
            <span className="eyebrow">● Приём тезисов открыт</span>
            <h1>
              Наука и<br />
              технологии
              <br />
              2027
            </h1>
            <p>
              Научная конференция для студентов, аспирантов и молодых
              исследователей
            </p>
            <div className="hero-actions">
              <Link className="button primary" to="/login">
                Подать тезисы
              </Link>
              <a className="text-link" href="#sections">
                Смотреть секции →
              </a>
            </div>
          </div>
          <Atom />
        </section>
        <div className="facts container">
          <div>
            <span>Даты конференции</span>
            <strong>20–22 января 2027</strong>
          </div>
          <div>
            <span>Формат участия</span>
            <strong>Онлайн</strong>
          </div>
          <div>
            <span>Приём тезисов</span>
            <strong>До 10 декабря 2026</strong>
          </div>
        </div>
        <section className="about container section-space" id="about">
          <div>
            <span className="eyebrow">О КОНФЕРЕНЦИИ</span>
            <h2>
              Цели и тематика
              <br />
              конференции
            </h2>
          </div>
          <div>
            <p className="lead">
              Конференция проводится для обсуждения результатов научных
              исследований и обмена опытом. К участию приглашаются студенты,
              аспиранты и молодые учёные.
            </p>
            <p>
              Подача и рецензирование тезисов осуществляются через личный
              кабинет участника.
            </p>
          </div>
        </section>
        <section className="sections-band" id="sections">
          <div className="container section-space">
            <span className="eyebrow">СЕКЦИИ</span>
            <h2>Научные направления</h2>
            <p className="intro">
              Выберите секцию, к которой относится ваш доклад.
            </p>
            <div className="section-grid">
              {sections.map((s, i) => (
                <Link className="section-card" key={s.title} to="/reports">
                  <span>0{i + 1}</span>
                  <div>
                    <h3>{s.title}</h3>
                    <p>{s.description}</p>
                  </div>
                  <b aria-hidden="true">↗</b>
                </Link>
              ))}
            </div>
          </div>
        </section>
        <section
          className="container section-space participation"
          id="participation"
        >
          <span className="eyebrow">УЧАСТИЕ</span>
          <h2>Порядок участия</h2>
          <p className="intro">
            Пройдите три простых шага, чтобы принять участие.
          </p>
          <div className="steps">
            {[
              [
                "Подача тезисов",
                "Зарегистрируйтесь, выберите секцию и загрузите документ.",
                "Новая заявка",
              ],
              [
                "Прохождение рецензирования",
                "Получите замечания и при необходимости отправьте новую версию.",
                "Замечания рецензентов",
              ],
              [
                "Получение решения",
                "Следите за статусом в личном кабинете. Принятый доклад появится в реестре.",
                "Доклад принят",
              ],
            ].map(([title, desc, visual], i) => (
              <div className={i === 1 ? "step reversed" : "step"} key={title}>
                <div>
                  <span className="step-number">Шаг {i + 1}</span>
                  <h3>{title}</h3>
                  <p>{desc}</p>
                </div>
                <div className="step-visual">
                  <div className="mock-card">
                    <small>НАУКА / 2027</small>
                    <h4>{visual}</h4>
                    <i />
                    <i />
                    <i />
                    <span>Перейти дальше →</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
        <section className="requirements-band">
          <div className="container section-space requirements">
            <div>
              <span className="eyebrow">ТРЕБОВАНИЯ</span>
              <h2>
                Требования
                <br />к тезисам
              </h2>
              <p>
                Оформите документ по шаблону конференции, проверьте сведения об
                авторах и выберите секцию.
              </p>
              <Link className="button blue-outline" to="/login">
                Подать тезисы
              </Link>
            </div>
            <dl>
              <div>
                <dt>Формат файла</dt>
                <dd>DOCX или PDF</dd>
              </div>
              <div>
                <dt>Сведения</dt>
                <dd>Название, авторы, организация, аннотация</dd>
              </div>
              <div>
                <dt>Оформление</dt>
                <dd>По шаблону конференции</dd>
              </div>
            </dl>
          </div>
        </section>
        <section className="container section-space accepted-preview">
          <span className="eyebrow">ДОКЛАДЫ</span>
          <h2>Принятые доклады</h2>
          <p>
            После рецензирования здесь появятся принятые работы, сгруппированные
            по научным секциям.
          </p>
          <Link className="button blue-outline" to="/reports">
            Перейти в реестр
          </Link>
        </section>
        <section className="container closing">
          <div>
            <h2>Примите участие в конференции</h2>
            <p>Подайте тезисы до 10 декабря 2026</p>
            <Link className="button white" to="/login">
              Подать тезисы
            </Link>
            <Link className="button ghost" to="/reports">
              Смотреть доклады
            </Link>
          </div>
          <Atom />
        </section>
      </main>
      <Footer />
    </>
  );
}

function Registry() {
  const [query, setQuery] = useState("");
  const [section, setSection] = useState("Все секции");
  const [expanded, setExpanded] = useState<number | null>(null);
  const registry = useQuery({
    queryKey: ["registry"],
    queryFn: () => apiJson<RegistrySection[]>("/registry"),
  });
  const registrySections = registry.data ?? [];
  const visibleReports: Report[] = registrySections.flatMap((group) =>
    group.reports.map((report) => ({
      ...report,
      section: group.title,
      abstract: report.annotation,
    })),
  );
  const filtered = visibleReports.filter(
    (r) =>
      (section === "Все секции" || r.section === section) &&
      (r.title + " " + r.authors)
        .toLocaleLowerCase("ru")
        .includes(query.trim().toLocaleLowerCase("ru")),
  );
  const groups = registrySections
    .map((group) => ({
      title: group.title,
      items: filtered.filter((r) => r.section === group.title),
    }))
    .filter((group) => group.items.length);
  return (
    <>
      <Header active="reports" />
      <main className="registry container">
        <div className="registry-top">
          <div>
            <h1>Принятые доклады</h1>
            <p>
              Наука и технологии 2027 · {visibleReports.length} работы после
              рецензирования
            </p>
          </div>
          <label className="search">
            <span aria-hidden="true">⌕</span>
            <input
              type="search"
              aria-label="Поиск по названию и авторам"
              placeholder="Поиск по названию и авторам"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
        </div>
        <div className="registry-layout">
          <aside className="filter" aria-label="Фильтр по секциям">
            <button
              className={section === "Все секции" ? "selected" : ""}
              onClick={() => setSection("Все секции")}
            >
              Все секции <span>{visibleReports.length}</span>
            </button>
            {registrySections.map((s) => (
              <button
                key={s.title}
                className={section === s.title ? "selected" : ""}
                onClick={() => setSection(s.title)}
              >
                {s.title}
                <span>
                  {visibleReports.filter((r) => r.section === s.title).length}
                </span>
              </button>
            ))}
          </aside>
          <div className="groups">
            {registry.isPending ? (
              <p role="status">Загрузка реестра…</p>
            ) : registry.isError ? (
              <p role="alert">{registry.error.message}</p>
            ) : groups.length ? (
              groups.map((g) => (
                <section key={g.title} className="group">
                  <h2>{g.title}</h2>
                  <div className="report-card">
                    {g.items.map((r) => (
                      <article className="report" key={r.id}>
                        <div className="report-head">
                          <div>
                            <h3>{r.title}</h3>
                            <p>
                              {r.authors} · {r.affiliation}
                            </p>
                          </div>
                          <button
                            aria-expanded={expanded === r.id}
                            aria-controls={"abstract-" + r.id}
                            onClick={() =>
                              setExpanded(expanded === r.id ? null : r.id)
                            }
                          >
                            {expanded === r.id ? "Скрыть ⌃" : "Аннотация ⌄"}
                          </button>
                        </div>
                        {expanded === r.id && (
                          <p className="abstract" id={"abstract-" + r.id}>
                            {r.abstract}
                          </p>
                        )}
                      </article>
                    ))}
                  </div>
                </section>
              ))
            ) : (
              <div className="no-results">
                <h2>Ничего не найдено</h2>
                <p>Проверьте запрос или выберите другую секцию.</p>
                <button
                  className="button blue-outline"
                  onClick={() => {
                    setQuery("");
                    setSection("Все секции");
                  }}
                >
                  Сбросить поиск
                </button>
              </div>
            )}
          </div>
        </div>
      </main>
    </>
  );
}
function ErrorPage({
  code,
  title,
  description,
}: {
  code: string;
  title: string;
  description: string;
}) {
  const { user } = useAuth();
  return (
    <>
      <div className="container error-header">
        <Link className="logo" to="/">
          НАУКА / 2027
        </Link>
      </div>
      <main className="error-page">
        <span>{code}</span>
        <h1>{title}</h1>
        <p>{description}</p>
        <Link
          className="button primary"
          to={code === "403" && user ? rolePages[user.role].path : "/"}
        >
          {code === "403" && user ? "В мой кабинет" : "На главную"}
        </Link>
      </main>
    </>
  );
}
export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/reports" element={<Registry />} />
      <Route path="/login" element={<AuthPage key="login" />} />
      <Route
        path="/register"
        element={<AuthPage key="register" registration />}
      />
      <Route
        path="/participant/*"
        element={
          <RoleGuard role="participant">
            <ParticipantApp />
          </RoleGuard>
        }
      />
      <Route
        path="/reviewer/*"
        element={
          <RoleGuard role="reviewer">
            <ReviewerApp />
          </RoleGuard>
        }
      />
      <Route
        path="/admin/*"
        element={
          <RoleGuard role="admin">
            <OrganizerApp />
          </RoleGuard>
        }
      />
      <Route
        path="/403"
        element={
          <ErrorPage
            code="403"
            title="Нет доступа"
            description="Эта страница недоступна для вашей роли."
          />
        }
      />
      <Route
        path="*"
        element={
          <ErrorPage
            code="404"
            title="Страница не найдена"
            description="Возможно, ссылка устарела или в ней опечатка."
          />
        }
      />
    </Routes>
  );
}
