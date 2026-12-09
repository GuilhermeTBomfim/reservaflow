import { z } from "zod";

export const identitySchema = z.object({
  name: z.string().trim().min(1, "Informe o nome.").max(255),
  last_name: z.string().trim().min(1, "Informe o sobrenome.").max(255),
  email: z.string().trim().max(254).pipe(z.email("Informe um e-mail válido.")),
});

export const newPasswordSchema = z
  .string()
  .min(8, "Use pelo menos 8 caracteres.");
