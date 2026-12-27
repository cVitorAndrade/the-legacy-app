"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@repo/ui/components/ui/button";
import { Checkbox } from "@repo/ui/components/ui/checkbox";
import { Input } from "@repo/ui/components/ui/input";
import { Label } from "@repo/ui/components/ui/label";
import {
  AlertCircle,
  AtSign,
  Key,
  Loader2,
  Lock,
  Mail,
  UserSquare,
} from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import {
  buildAuthPageHref,
  useAuthActions,
} from "../../../../hooks/use-auth-actions";
import {
  createUserFormSchema,
  mapRegisterError,
  type CreateUserFormValues,
  type RegisterServerField,
} from "../../../../lib/auth-form-errors";
import {
  AuthFormFooter,
  AuthSocialButtons,
} from "../../_components/auth-social-buttons";

const NAME_INPUT_ID = "signup-name";
const NAME_ERROR_ID = "signup-name-error";
const EMAIL_INPUT_ID = "signup-email";
const EMAIL_ERROR_ID = "signup-email-error";
const USERNAME_INPUT_ID = "signup-username";
const USERNAME_ERROR_ID = "signup-username-error";
const PASSWORD_INPUT_ID = "signup-password";
const PASSWORD_ERROR_ID = "signup-password-error";
const MATCH_PASSWORD_INPUT_ID = "signup-match-password";
const MATCH_PASSWORD_ERROR_ID = "signup-match-password-error";
const TERMS_INPUT_ID = "signup-terms";
const TERMS_ERROR_ID = "signup-terms-error";

export function CreateUserForm() {
  const { register: registerAction, rawRedirect } = useAuthActions();
  const [formError, setFormError] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const createUserForm = useForm<CreateUserFormValues>({
    resolver: zodResolver(createUserFormSchema),
    mode: "onBlur",
    reValidateMode: "onChange",
    defaultValues: {
      name: "",
      username: "",
      email: "",
      password: "",
      matchPassword: "",
      acceptedTermsAndPrivacyPolicy: false,
    },
  });

  const { isSubmitting, errors } = createUserForm.formState;
  const loginHref = buildAuthPageHref("/login", rawRedirect);

  const onSubmit = async ({
    name,
    email,
    password,
    username,
  }: CreateUserFormValues) => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setFormError(null);

    try {
      await registerAction({ email, name, password, username });
    } catch (error) {
      const mapped = mapRegisterError(error);
      setFormError(mapped.bannerMessage);

      const fieldsWithErrors = Object.entries(mapped.fieldErrors) as Array<
        [RegisterServerField, string | undefined]
      >;
      let firstInvalidField: RegisterServerField | null = null;
      for (const [field, message] of fieldsWithErrors) {
        if (!message) continue;
        createUserForm.setError(field, { type: "server", message });
        if (!firstInvalidField) {
          firstInvalidField = field;
        }
      }

      if (firstInvalidField) {
        createUserForm.setFocus(firstInvalidField);
      }
    } finally {
      submittingRef.current = false;
    }
  };

  return (
    <div className="mx-auto w-full max-w-md space-y-6">
      <div>
        <h1 className="mb-2 font-heading text-3xl font-black tracking-tighter text-foreground uppercase">
          Inicie Sua Jornada
        </h1>
        <p className="text-sm font-medium text-muted-foreground">
          Registre-se, monte seu elenco e prepare-se para disputar o topo da
          federação.
        </p>
      </div>

      {formError ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-md border border-destructive/40 bg-destructive/10 px-3.5 py-3 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{formError}</span>
        </div>
      ) : null}

      <form
        noValidate
        onSubmit={createUserForm.handleSubmit(onSubmit)}
        className="flex flex-col gap-4"
      >
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label
              htmlFor={NAME_INPUT_ID}
              className="block text-[10px] font-bold tracking-widest text-muted-foreground uppercase"
            >
              Nome
            </Label>

            <div className="group relative">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                <UserSquare
                  className="size-4 text-muted-foreground"
                  aria-hidden="true"
                />
              </div>

              <Controller
                name="name"
                control={createUserForm.control}
                render={({ field }) => (
                  <Input
                    {...field}
                    id={NAME_INPUT_ID}
                    type="text"
                    autoComplete="name"
                    disabled={isSubmitting}
                    aria-invalid={Boolean(errors.name)}
                    aria-describedby={errors.name ? NAME_ERROR_ID : undefined}
                    className="h-auto rounded-md border-border/50 bg-card py-3 pr-4 pl-9 placeholder:text-muted-foreground/75 focus-visible:ring-2"
                    placeholder="Castolo Legend"
                  />
                )}
              />
            </div>

            {errors.name?.message ? (
              <p
                id={NAME_ERROR_ID}
                aria-live="polite"
                className="text-xs text-destructive"
              >
                {errors.name.message}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-2">
            <Label
              htmlFor={EMAIL_INPUT_ID}
              className="block text-[10px] font-bold tracking-widest text-muted-foreground uppercase"
            >
              E-mail
            </Label>

            <div className="group relative">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                <Mail
                  className="size-4 text-muted-foreground"
                  aria-hidden="true"
                />
              </div>

              <Controller
                name="email"
                control={createUserForm.control}
                render={({ field }) => (
                  <Input
                    {...field}
                    id={EMAIL_INPUT_ID}
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    disabled={isSubmitting}
                    aria-invalid={Boolean(errors.email)}
                    aria-describedby={errors.email ? EMAIL_ERROR_ID : undefined}
                    className="h-auto rounded-md border-border/50 bg-card py-3 pr-4 pl-9 placeholder:text-muted-foreground/75 focus-visible:ring-2"
                    placeholder="castolo@the-legacy.gg"
                  />
                )}
              />
            </div>

            {errors.email?.message ? (
              <p
                id={EMAIL_ERROR_ID}
                aria-live="polite"
                className="text-xs text-destructive"
              >
                {errors.email.message}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-2">
            <Label
              htmlFor={USERNAME_INPUT_ID}
              className="block text-[10px] font-bold tracking-widest text-muted-foreground uppercase"
            >
              Nome de Usuário
            </Label>

            <div className="group relative">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                <AtSign
                  className="size-4 text-muted-foreground"
                  aria-hidden="true"
                />
              </div>

              <Controller
                name="username"
                control={createUserForm.control}
                render={({ field }) => (
                  <Input
                    {...field}
                    id={USERNAME_INPUT_ID}
                    type="text"
                    autoComplete="username"
                    disabled={isSubmitting}
                    aria-invalid={Boolean(errors.username)}
                    aria-describedby={
                      errors.username ? USERNAME_ERROR_ID : undefined
                    }
                    className="h-auto rounded-md border-border/50 bg-card py-3 pr-4 pl-9 placeholder:text-muted-foreground/75 focus-visible:ring-2"
                    placeholder="castolo_legend"
                  />
                )}
              />
            </div>

            {errors.username?.message ? (
              <p
                id={USERNAME_ERROR_ID}
                aria-live="polite"
                className="text-xs text-destructive"
              >
                {errors.username.message}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-2">
            <Label
              htmlFor={PASSWORD_INPUT_ID}
              className="block text-[10px] font-bold tracking-widest text-muted-foreground uppercase"
            >
              Senha
            </Label>

            <div className="group relative">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                <Key
                  className="size-4 text-muted-foreground"
                  aria-hidden="true"
                />
              </div>

              <Controller
                name="password"
                control={createUserForm.control}
                render={({ field }) => (
                  <Input
                    {...field}
                    id={PASSWORD_INPUT_ID}
                    type="password"
                    autoComplete="new-password"
                    disabled={isSubmitting}
                    aria-invalid={Boolean(errors.password)}
                    aria-describedby={
                      errors.password ? PASSWORD_ERROR_ID : undefined
                    }
                    className="h-auto rounded-md border-border/50 bg-card py-3 pr-4 pl-9 placeholder:text-muted-foreground/75 focus-visible:ring-2"
                    placeholder="••••••••••••"
                  />
                )}
              />
            </div>

            {errors.password?.message ? (
              <p
                id={PASSWORD_ERROR_ID}
                aria-live="polite"
                className="text-xs text-destructive"
              >
                {errors.password.message}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-2">
            <Label
              htmlFor={MATCH_PASSWORD_INPUT_ID}
              className="block text-[10px] font-bold tracking-widest text-muted-foreground uppercase"
            >
              Confirmar Senha
            </Label>

            <div className="group relative">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                <Lock
                  className="size-4 text-muted-foreground"
                  aria-hidden="true"
                />
              </div>

              <Controller
                name="matchPassword"
                control={createUserForm.control}
                render={({ field }) => (
                  <Input
                    {...field}
                    id={MATCH_PASSWORD_INPUT_ID}
                    type="password"
                    autoComplete="new-password"
                    disabled={isSubmitting}
                    aria-invalid={Boolean(errors.matchPassword)}
                    aria-describedby={
                      errors.matchPassword ? MATCH_PASSWORD_ERROR_ID : undefined
                    }
                    className="h-auto rounded-md border-border/50 bg-card py-3 pr-4 pl-9 placeholder:text-muted-foreground/75 focus-visible:ring-2"
                    placeholder="••••••••••••"
                  />
                )}
              />
            </div>

            {errors.matchPassword?.message ? (
              <p
                id={MATCH_PASSWORD_ERROR_ID}
                aria-live="polite"
                className="text-xs text-destructive"
              >
                {errors.matchPassword.message}
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <div className="mt-4 flex items-center gap-3">
            <div className="flex h-5 items-center">
              <Controller
                name="acceptedTermsAndPrivacyPolicy"
                control={createUserForm.control}
                render={({ field }) => (
                  <Checkbox
                    id={TERMS_INPUT_ID}
                    ref={field.ref}
                    name={field.name}
                    checked={field.value}
                    disabled={isSubmitting}
                    aria-invalid={Boolean(errors.acceptedTermsAndPrivacyPolicy)}
                    aria-describedby={
                      errors.acceptedTermsAndPrivacyPolicy
                        ? TERMS_ERROR_ID
                        : undefined
                    }
                    onBlur={field.onBlur}
                    onCheckedChange={(checked) =>
                      field.onChange(checked === true)
                    }
                  />
                )}
              />
            </div>
            <Label
              className="text-xs text-muted-foreground"
              htmlFor={TERMS_INPUT_ID}
            >
              Eu aceito os{" "}
              <a
                className="rounded-xs font-bold text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                href="#"
              >
                Termos de Uso
              </a>{" "}
              e{" "}
              <a
                className="rounded-xs font-bold text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                href="#"
              >
                Política de Privacidade
              </a>
              .
            </Label>
          </div>

          {errors.acceptedTermsAndPrivacyPolicy?.message ? (
            <p
              id={TERMS_ERROR_ID}
              aria-live="polite"
              className="text-xs text-destructive"
            >
              {errors.acceptedTermsAndPrivacyPolicy.message}
            </p>
          ) : null}
        </div>

        <Button
          type="submit"
          disabled={isSubmitting}
          aria-busy={isSubmitting}
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-md bg-primary px-5 py-2.5 font-sans text-xs font-black tracking-widest text-primary-foreground uppercase shadow-md shadow-primary/20 transition-all hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Criando conta...
            </>
          ) : (
            "Criar Conta"
          )}
        </Button>
      </form>

      <AuthSocialButtons
        dividerLabel="Ou Cadastre-se via"
        actionPrefix="Cadastro"
      />

      <p className="pt-4 text-center text-sm text-muted-foreground">
        Já possui uma conta?{" "}
        <Link
          className="rounded-xs font-bold text-secondary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          href={loginHref}
        >
          Entrar
        </Link>
        .
      </p>

      <AuthFormFooter />
    </div>
  );
}
