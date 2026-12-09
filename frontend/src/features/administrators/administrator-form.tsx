import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { InputField } from "@/components/ui/input-field";
import {
  identitySchema,
  newPasswordSchema,
} from "@/features/account/identity-fields";
import type { SessionUser } from "@/features/auth/session";

const administratorSchema = identitySchema.extend({
  password: z.string(),
});
export type AdministratorFields = z.infer<typeof administratorSchema>;

export function AdministratorForm({
  user,
  busy,
  error,
  onSubmit,
  onCancel,
}: {
  user?: SessionUser;
  busy: boolean;
  error?: string;
  onSubmit: (values: AdministratorFields) => void;
  onCancel: () => void;
}) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<AdministratorFields>({
    resolver: zodResolver(
      user
        ? administratorSchema
        : administratorSchema.extend({ password: newPasswordSchema }),
    ),
    defaultValues: {
      name: user?.name ?? "",
      last_name: user?.last_name ?? "",
      email: user?.email ?? "",
      password: "",
    },
  });

  return (
    <form noValidate className="grid gap-4" onSubmit={handleSubmit(onSubmit)}>
      <fieldset disabled={busy} className="grid min-w-0 gap-4 sm:grid-cols-2">
        <InputField
          label="Nome"
          autoComplete="off"
          required
          error={errors.name?.message}
          {...register("name")}
        />
        <InputField
          label="Sobrenome"
          autoComplete="off"
          required
          error={errors.last_name?.message}
          {...register("last_name")}
        />
        <div className="sm:col-span-2">
          <InputField
            label="E-mail"
            type="email"
            autoComplete="off"
            required
            error={errors.email?.message}
            {...register("email")}
          />
        </div>
        {!user && (
          <InputField
            label="Senha inicial"
            hint="Use pelo menos 8 caracteres."
            type="password"
            autoComplete="new-password"
            required
            error={errors.password?.message}
            {...register("password")}
          />
        )}
      </fieldset>
      {error && (
        <p role="alert" className="text-danger text-sm">
          {error}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <button
          type="button"
          className="list-button"
          disabled={busy}
          onClick={onCancel}
        >
          Cancelar
        </button>
        <button type="submit" className="primary-button" disabled={busy}>
          {busy ? "Salvando…" : "Salvar"}
        </button>
      </div>
    </form>
  );
}
