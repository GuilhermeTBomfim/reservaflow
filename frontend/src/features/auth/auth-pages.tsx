import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Link, Navigate, useLocation, useNavigate } from "react-router";
import { z } from "zod";
import { roleHome } from "@/components/layout/navigation";
import { InputField } from "@/components/ui/input-field";
import { AuthForm, AuthLayout, authLink } from "@/features/auth/auth-layout";
import { useRestoreSession } from "@/features/auth/guards";
import {
  authHttp,
  responseStatus,
  signIn,
  signOut,
  useSession,
} from "@/features/auth/session";

const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, "Use até 254 caracteres.")
  .pipe(z.email("Informe um e-mail válido."));
const password = z.string().min(1, "Informe a senha.");
const newPassword = z
  .string()
  .min(8, "A senha deve ter pelo menos oito caracteres.");
const name = z
  .string()
  .trim()
  .min(1, "Preencha este campo.")
  .max(255, "Use até 255 caracteres.");

const loginSchema = z.object({ email, password });
const registerSchema = z.object({
  name,
  last_name: name,
  email,
  password: newPassword,
});
const recoverySchema = z.object({ email });
const resetSchema = z
  .object({
    password: newPassword,
    confirmation: z.string().min(1, "Confirme a nova senha."),
  })
  .refine(({ password, confirmation }) => password === confirmation, {
    path: ["confirmation"],
    message: "As senhas precisam ser iguais.",
  });

function authError(
  error: unknown,
  action: "login" | "register" | "recovery" | "reset",
) {
  const status = responseStatus(error);
  if (status === 401 && action === "login") return "E-mail ou senha inválidos.";
  if (status === 409 && action === "register")
    return "Este e-mail já está cadastrado.";
  if (status === 400 && action === "reset")
    return "Este link é inválido ou expirou. Solicite um novo link de recuperação.";
  if (status === 429)
    return "Limite de tentativas atingido. Aguarde e tente novamente.";
  if (status === 422) return "Confira os campos e tente novamente.";
  return "Não foi possível concluir a solicitação. Tente novamente.";
}

const loginLink = (
  <Link className={authLink} to="/">
    Voltar para o login
  </Link>
);

export function LoginPage() {
  const { user, status, logoutFailed } = useSession();
  const location = useLocation();
  const notice = location.state?.notice as string | undefined;
  const form = useForm({ resolver: zodResolver(loginSchema) });

  useRestoreSession();
  if (user) return <Navigate to={roleHome(user.role)} replace />;

  return (
    <AuthLayout
      title="Entrar no ReservaFlow"
      description="Use seu e-mail e senha para acessar sua conta."
      footer={
        <>
          Ainda não tem conta?{" "}
          <Link className={authLink} to="/cadastro">
            Criar conta
          </Link>
        </>
      }
    >
      {(notice || logoutFailed) && (
        <p
          role={logoutFailed ? "alert" : "status"}
          className="text-muted-foreground text-sm"
        >
          {logoutFailed ? (
            <>
              Não foi possível confirmar a saída.{" "}
              <button
                type="button"
                className={authLink}
                onClick={() => void signOut()}
              >
                Tentar sair novamente
              </button>
            </>
          ) : (
            notice
          )}
        </p>
      )}
      {status === "initial" && (
        <p role="status" className="text-muted-foreground text-sm">
          Verificando sua sessão…
        </p>
      )}
      <AuthForm
        label="Entrar"
        pending={form.formState.isSubmitting || status === "initial"}
        error={form.formState.errors.root?.message}
        onSubmit={form.handleSubmit(async (values) => {
          form.clearErrors("root");
          try {
            await signIn(values);
          } catch (error) {
            form.setError("root", { message: authError(error, "login") });
          }
        })}
      >
        <InputField
          label="E-mail"
          type="email"
          autoComplete="username"
          required
          error={form.formState.errors.email?.message}
          {...form.register("email")}
        />
        <InputField
          label="Senha"
          type="password"
          autoComplete="current-password"
          required
          error={form.formState.errors.password?.message}
          {...form.register("password")}
        />
        <Link
          className={`${authLink} justify-self-end text-xs`}
          to="/recuperar-senha"
        >
          Esqueci minha senha
        </Link>
      </AuthForm>
    </AuthLayout>
  );
}

export function RegisterPage() {
  const form = useForm({ resolver: zodResolver(registerSchema) });
  const navigate = useNavigate();

  return (
    <AuthLayout
      title="Criar conta"
      description="Cadastre seus dados para acessar o ReservaFlow."
      footer={
        <>
          Já tem uma conta?{" "}
          <Link className={authLink} to="/">
            Entrar
          </Link>
        </>
      }
    >
      <AuthForm
        label="Criar conta"
        separateActions
        pending={form.formState.isSubmitting}
        error={form.formState.errors.root?.message}
        onSubmit={form.handleSubmit(async (values) => {
          try {
            await authHttp.post("/register", values);
            navigate("/", {
              replace: true,
              state: {
                notice: "Cadastro concluído. Entre com seu e-mail e senha.",
              },
            });
          } catch (error) {
            form.setError("root", { message: authError(error, "register") });
          }
        })}
      >
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <InputField
            label="Nome"
            autoComplete="given-name"
            required
            error={form.formState.errors.name?.message}
            {...form.register("name")}
          />
          <InputField
            label="Sobrenome"
            autoComplete="family-name"
            required
            error={form.formState.errors.last_name?.message}
            {...form.register("last_name")}
          />
        </div>
        <InputField
          label="E-mail"
          type="email"
          autoComplete="username"
          required
          error={form.formState.errors.email?.message}
          {...form.register("email")}
        />
        <InputField
          label="Senha"
          type="password"
          autoComplete="new-password"
          required
          hint="Use pelo menos oito caracteres."
          error={form.formState.errors.password?.message}
          {...form.register("password")}
        />
      </AuthForm>
    </AuthLayout>
  );
}

export function RecoveryPage() {
  const form = useForm({ resolver: zodResolver(recoverySchema) });
  const [sent, setSent] = useState(false);
  return (
    <AuthLayout
      title="Recuperar senha"
      description="Informe o e-mail usado no cadastro."
      footer={loginLink}
    >
      {sent ? (
        <p
          role="status"
          className="rounded-lg bg-emerald-50 p-4 text-sm leading-relaxed text-emerald-900"
        >
          Se houver uma conta ativa com esse e-mail, enviaremos as instruções de
          recuperação.
        </p>
      ) : (
        <AuthForm
          label="Enviar link de recuperação"
          pending={form.formState.isSubmitting}
          error={form.formState.errors.root?.message}
          onSubmit={form.handleSubmit(async (values) => {
            try {
              await authHttp.post("/password-recovery", values);
              setSent(true);
            } catch (error) {
              form.setError("root", { message: authError(error, "recovery") });
            }
          })}
        >
          <InputField
            label="E-mail"
            type="email"
            autoComplete="email"
            required
            error={form.formState.errors.email?.message}
            {...form.register("email")}
          />
        </AuthForm>
      )}
    </AuthLayout>
  );
}

export function ResetPage() {
  const form = useForm({ resolver: zodResolver(resetSchema) });
  const location = useLocation();
  const navigate = useNavigate();
  const [token] = useState(() =>
    new URLSearchParams(location.hash.slice(1)).get("token"),
  );

  useEffect(() => {
    if (location.hash) navigate(location.pathname, { replace: true });
  }, [location.hash, location.pathname, navigate]);

  return (
    <AuthLayout
      title="Redefinir senha"
      description="Escolha uma nova senha para sua conta."
      footer={loginLink}
    >
      {token && /^[A-Za-z0-9_-]{43}$/.test(token) ? (
        <AuthForm
          label="Salvar nova senha"
          separateActions
          pending={form.formState.isSubmitting}
          error={form.formState.errors.root?.message}
          onSubmit={form.handleSubmit(async ({ password: replacement }) => {
            try {
              await authHttp.post("/password-reset", {
                token,
                password: replacement,
              });
              await signOut();
              navigate("/", {
                replace: true,
                state: { notice: "Senha atualizada. Entre com a nova senha." },
              });
            } catch (error) {
              form.setError("root", { message: authError(error, "reset") });
            }
          })}
        >
          <InputField
            label="Nova senha"
            type="password"
            autoComplete="new-password"
            required
            hint="Use pelo menos oito caracteres."
            error={form.formState.errors.password?.message}
            {...form.register("password")}
          />
          <InputField
            label="Confirme a nova senha"
            type="password"
            autoComplete="new-password"
            required
            error={form.formState.errors.confirmation?.message}
            {...form.register("confirmation")}
          />
          <Link
            className={`${authLink} justify-self-end text-xs`}
            to="/recuperar-senha"
          >
            Solicitar outro link
          </Link>
        </AuthForm>
      ) : (
        <p role="alert" className="text-danger text-sm">
          Link de redefinição inválido.{" "}
          <Link to="/recuperar-senha" className={authLink}>
            Solicitar outro link
          </Link>
        </p>
      )}
    </AuthLayout>
  );
}
