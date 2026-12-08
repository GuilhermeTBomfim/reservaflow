import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { InputField } from "@/components/ui/input-field";

afterEach(cleanup);

test("associa label, obrigatoriedade, instrução e erro ao campo", () => {
  const { rerender } = render(
    <InputField
      label="E-mail"
      type="email"
      required
      defaultValue="conta@example.org"
      hint="Use seu e-mail de trabalho."
    />,
  );
  const input = screen.getByRole("textbox", { name: "E-mail" });
  expect(input).toBeRequired();
  expect(input).toHaveAccessibleDescription("Use seu e-mail de trabalho.");
  expect(input).not.toBeInvalid();

  rerender(
    <InputField
      label="E-mail"
      type="email"
      required
      defaultValue="conta@example.org"
      hint="Use seu e-mail de trabalho."
      error="Informe um e-mail válido."
    />,
  );
  expect(input).toBeInvalid();
  expect(input).toHaveAccessibleDescription(
    "Use seu e-mail de trabalho. Informe um e-mail válido.",
  );
});

test("usa o id fornecido e mantém o estado desabilitado e uma descrição externa", () => {
  render(
    <>
      <p id="policy">Preenchimento disponível após o cadastro.</p>
      <InputField id="name" label="Nome" disabled aria-describedby="policy" />
    </>,
  );
  const input = screen.getByLabelText("Nome");
  expect(input).toHaveAttribute("id", "name");
  expect(input).toBeDisabled();
  expect(input).toHaveAccessibleDescription(
    "Preenchimento disponível após o cadastro.",
  );
});
