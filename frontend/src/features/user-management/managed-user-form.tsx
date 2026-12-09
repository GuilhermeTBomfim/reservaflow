import { useId } from "react";
import { DialogFormActions, FormDialog } from "@/components/ui/form-dialog";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { InputField } from "@/components/ui/input-field";
import {
  identitySchema,
  newPasswordSchema,
} from "@/features/account/identity-fields";
import type { SessionUser } from "@/features/auth/session";

const managedUserSchema = identitySchema.extend({
  password: z.string(),
});
export type ManagedUserFields = z.infer<typeof managedUserSchema>;

export function ManagedUserForm({
  title,
  user,
  busy,
  error,
  onSubmit,
  onCancel,
}: {
  title: string;
  user?: SessionUser;
  busy: boolean;
  error?: string;
  onSubmit: (values: ManagedUserFields) => void;
  onCancel: () => void;
}) {
  const formId = useId();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ManagedUserFields>({
    resolver: zodResolver(
      user
        ? managedUserSchema
        : managedUserSchema.extend({ password: newPasswordSchema }),
    ),
    defaultValues: {
      name: user?.name ?? "",
      last_name: user?.last_name ?? "",
      email: user?.email ?? "",
      password: "",
    },
  });

  return (
    <FormDialog
      title={title}
      description="Preencha os dados da conta."
      busy={busy}
      onClose={onCancel}
      footer={
        <DialogFormActions formId={formId} busy={busy} onCancel={onCancel} />
      }
    >
      <form
        id={formId}
        noValidate
        className="grid gap-4"
        onSubmit={handleSubmit(onSubmit)}
      >
        <fieldset
          disabled={busy}
          className="grid min-w-0 items-start gap-4 sm:grid-cols-2"
        >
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
      </form>
    </FormDialog>
  );
}
