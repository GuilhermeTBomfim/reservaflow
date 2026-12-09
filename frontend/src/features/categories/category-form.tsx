import { useId } from "react";
import { DialogFormActions, FormDialog } from "@/components/ui/form-dialog";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { InputField } from "@/components/ui/input-field";

const categorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Informe o nome.")
    .max(255, "Use até 255 caracteres."),
});
type Fields = z.infer<typeof categorySchema>;

export function CategoryForm({
  title,
  name,
  error,
  busy,
  onCancel,
  onSave,
}: {
  title: string;
  name: string;
  error?: string;
  busy: boolean;
  onCancel: () => void;
  onSave: (name: string) => void;
}) {
  const formId = useId();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Fields>({
    resolver: zodResolver(categorySchema),
    defaultValues: { name },
  });

  return (
    <FormDialog
      title={title}
      description="Informe o nome da categoria."
      busy={busy}
      onClose={onCancel}
      className="w-[min(440px,calc(100%-2rem))]"
      footer={
        <DialogFormActions formId={formId} busy={busy} onCancel={onCancel} />
      }
    >
      <form
        id={formId}
        className="grid gap-4"
        noValidate
        onSubmit={handleSubmit(({ name }) => onSave(name))}
      >
        <InputField
          label="Nome"
          required
          disabled={busy}
          error={errors.name?.message}
          {...register("name")}
        />
        {error && (
          <p role="alert" className="text-danger text-sm">
            {error}
          </p>
        )}
      </form>
    </FormDialog>
  );
}
