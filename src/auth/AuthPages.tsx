import { rolePages } from "./rolePages";
import { useState, type FormEvent, type ReactNode } from "react";
import { Link, Navigate } from "react-router-dom";
import { useAuth } from "./useAuth";
import type { UserRole } from "./auth";

export function RoleGuard({
  role,
  children,
}: {
  role: UserRole;
  children: ReactNode;
}) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== role) return <Navigate to="/403" replace />;
  return children;
}

function AuthArtwork() {
  return (
    <aside className="auth-artwork" aria-label="Наука и технологии 2027">
      <img
        className="auth-atom-image"
        src="/images/conference-atom.png"
        alt=""
        aria-hidden="true"
      />
      <strong>Наука и технологии 2027</strong>
      <span>20–22 января 2027 · Онлайн</span>
      <span className="auth-status">
        <img src="/images/conference-status-dot.svg" alt="" />
        Приём тезисов открыт
      </span>
    </aside>
  );
}

export function AuthPage({ registration = false }: { registration?: boolean }) {
  const { user, login, register } = useAuth();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  if (user) return <Navigate to={rolePages[user.role].path} replace />;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const name = String(data.get("name") ?? "").trim();
    const email = String(data.get("email") ?? "").trim();
    const password = String(data.get("password") ?? "");
    setError("");
    if (registration && !name) {
      setError("Укажите имя и фамилию.");
      return;
    }
    if (registration && password !== data.get("confirmation")) {
      setError("Пароли не совпадают.");
      return;
    }
    setPending(true);
    try {
      if (registration) await register(name, email, password);
      else await login(email, password);
      form.reset();
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Не удалось выполнить вход. Попробуйте ещё раз.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="auth-shell">
      <header className="auth-brand-row">
        <Link className="auth-brand" to="/">
          НАУКА / 2027
        </Link>
        <Link className="auth-home-link" to="/">
          ← На главную
        </Link>
      </header>

      <section className="auth-panel" aria-labelledby="auth-title">
        <div className="auth-form-column">
          <div className="auth-form-content">
            <nav className="auth-tabs" aria-label="Вход или регистрация">
              <Link
                to="/login"
                aria-current={!registration ? "page" : undefined}
                className={!registration ? "selected" : ""}
              >
                Вход
              </Link>
              <Link
                to="/register"
                aria-current={registration ? "page" : undefined}
                className={registration ? "selected" : ""}
              >
                Регистрация
              </Link>
            </nav>

            <h1 id="auth-title">
              {registration ? "Регистрация" : "Вход в кабинет"}
            </h1>
            <p className="auth-intro">
              {registration
                ? "Создайте аккаунт, чтобы подать тезисы"
                : "Введите email и пароль."}
            </p>

            <form onSubmit={submit} aria-busy={pending}>
              <fieldset disabled={pending}>
                {registration && (
                  <label>
                    Имя и фамилия
                    <input
                      name="name"
                      autoComplete="name"
                      placeholder="Иван Иванов"
                      required
                      maxLength={100}
                    />
                  </label>
                )}
                <label>
                  {registration ? "Email" : "Email или логин"}
                  <input
                    name="email"
                    type={registration ? "email" : "text"}
                    autoComplete="username"
                    placeholder={
                      registration
                        ? "name@example.com"
                        : "name@example.com или reviewer"
                    }
                    required
                    maxLength={254}
                  />
                </label>
                <label>
                  Пароль
                  <input
                    name="password"
                    type="password"
                    autoComplete={
                      registration ? "new-password" : "current-password"
                    }
                    placeholder={
                      registration ? "Не менее 8 символов" : "Введите пароль"
                    }
                    required
                    minLength={registration ? 8 : 1}
                    maxLength={128}
                  />
                </label>
                {registration && (
                  <label>
                    Повторите пароль
                    <input
                      name="confirmation"
                      type="password"
                      autoComplete="new-password"
                      placeholder="Введите пароль ещё раз"
                      required
                      maxLength={128}
                    />
                  </label>
                )}
                {error && (
                  <p className="form-error" role="alert">
                    {error}
                  </p>
                )}
                <button className="button primary auth-submit" type="submit">
                  {pending
                    ? "Подождите…"
                    : registration
                      ? "Зарегистрироваться"
                      : "Войти"}
                </button>
              </fieldset>
            </form>

            <p className="auth-switch">
              {registration ? "Уже есть аккаунт?" : "Нет аккаунта?"}{" "}
              <Link
                to={registration ? "/login" : "/register"}
                className="text-link"
              >
                {registration ? "Войти" : "Зарегистрироваться"}
              </Link>
            </p>
          </div>
        </div>
        <AuthArtwork />
      </section>
    </main>
  );
}
