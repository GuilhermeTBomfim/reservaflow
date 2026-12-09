import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { Card } from "@/components/ui/card";
import { InputField } from "@/components/ui/input-field";
import {
  api,
  responseStatus,
  useSession,
  type SessionUser,
} from "@/features/auth/session";
import { identitySchema, newPasswordSchema } from "./identity-fields";

const profileSchema = identitySchema.extend({
  new_password: z.union([z.literal(""), newPasswordSchema]),
  current_password: z.string(),
});
type ProfileFields = z.infer<typeof profileSchema>;

function defaults(user: SessionUser): ProfileFields {
  return {
    name: user.name,
    last_name: user.last_name,
    email: user.email,
    current_password: "",
    new_password: "",
  };
}

export function ProfileForm({ user }: { user: SessionUser }) {
  const {
    handleSubmit,
    register,
    control,
    reset,
    formState: { errors },
  } = useForm<ProfileFields>({
    resolver: zodResolver(
      profileSchema.superRefine((values, context) => {
        if (
          (values.email.toLowerCase() !== user.email || values.new_password) &&
          !values.current_password
        ) {
          context.addIssue({
            code: "custom",
            message: "Informe a senha atual.",
            path: ["current_password"],
          });
        }
      }),
    ),
    defaultValues: defaults(user),
  });
  const [email, newPassword] = useWatch({
    control,
    name: ["email", "new_password"],
  });
  const needsPassword =
    email.trim().toLowerCase() !== user.email || Boolean(newPassword);
  const mutation = useMutation({
    mutationFn: async ({
      current_password,
      new_password,
      ...identity
    }: ProfileFields) =>
      (
        await api.put<SessionUser>("/users/me", {
          ...identity,
          current_password: needsPassword ? current_password : undefined,
          new_password: new_password || undefined,
        })
      ).data,
    onSuccess(updated) {
      useSession.setState((state) =>
        state.user?.id === updated.id ? { user: updated } : state,
      );
      reset(defaults(updated));
    },
  });

  const status = responseStatus(mutation.error);
  const error =
    status === 403
      ? "A senha atual está incorreta."
      : status === 409
        ? "Já existe uma conta com esse e-mail."
        : "Não foi possível atualizar o perfil. Tente novamente.";

  return (
    <Card aria-labelledby="profile-form-title">
      <h2 id="profile-form-title" className="text-lg font-semibold">
        Editar perfil
      </h2>
      <form
        noValidate
        className="grid gap-6"
        onSubmit={handleSubmit((values) => mutation.mutate(values))}
      >
        <fieldset
          disabled={mutation.isPending}
          className="grid min-w-0 items-start gap-4 sm:grid-cols-2"
        >
          <InputField
            label="Nome"
            autoComplete="given-name"
            required
            error={errors.name?.message}
            {...register("name")}
          />
          <InputField
            label="Sobrenome"
            autoComplete="family-name"
            required
            error={errors.last_name?.message}
            {...register("last_name")}
          />
          <div className="sm:col-span-2">
            <InputField
              label="E-mail"
              type="email"
              autoComplete="email"
              required
              error={errors.email?.message}
              {...register("email")}
            />
          </div>
          <div className="border-border grid gap-3 border-t pt-4 sm:col-span-2">
            <div>
              <h3 className="text-base font-semibold">Segurança</h3>
              <p className="text-muted-foreground text-xs">
                Preencha a nova senha se quiser alterá-la.
              </p>
            </div>
            <div className="max-w-sm">
              <InputField
                label="Nova senha"
                hint="Use pelo menos 8 caracteres para trocar a senha."
                type="password"
                autoComplete="new-password"
                error={errors.new_password?.message}
                {...register("new_password")}
              />
            </div>
          </div>
          {needsPassword && (
            <div className="sm:col-span-2">
              <InputField
                label="Senha atual"
                type="password"
                autoComplete="current-password"
                required
                error={errors.current_password?.message}
                {...register("current_password")}
              />
            </div>
          )}
        </fieldset>
        {mutation.isError && (
          <p role="alert" className="text-danger text-sm">
            {error}
          </p>
        )}
        {mutation.isSuccess && (
          <p role="status" className="text-success text-sm">
            Perfil atualizado.
          </p>
        )}
        <div className="form-actions">
          <button
            type="submit"
            className="primary-button"
            disabled={mutation.isPending}
          >
            {mutation.isPending ? "Salvando…" : "Salvar perfil"}
          </button>
        </div>
      </form>
    </Card>
  );
}
