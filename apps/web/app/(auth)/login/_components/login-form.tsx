"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@repo/ui/components/ui/button";
import { Input } from "@repo/ui/components/ui/input";
import { Label } from "@repo/ui/components/ui/label";
import { AlertCircle, Key, Loader2, Mail } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import {
  buildAuthPageHref,
  useAuthActions,
} from "../../../../hooks/use-auth-actions";
import {
  loginFormSchema,
  mapLoginError,
  type LoginFormField,
  type LoginFormValues,
} from "../../../../lib/auth-form-errors";
import {
  AuthFormFooter,
  AuthSocialButtons,
} from "../../_components/auth-social-buttons";

const EMAIL_INPUT_ID = "login-email";
const EMAIL_ERROR_ID = "login-email-error";
const PASSWORD_INPUT_ID = "login-password";
const PASSWORD_ERROR_ID = "login-password-error";

export function LoginForm() {
  const { login, rawRedirect } = useAuthActions();
  const [formError, setFormError] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const loginForm = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
    mode: "onBlur",
    reValidateMode: "onChange",
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const { isSubmitting, errors } = loginForm.formState;
  const signupHref = buildAuthPageHref("/signup", rawRedirect);

  const onSubmit = async (values: LoginFormValues) => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setFormError(null);

    try {
      await login(values);
    } catch (error) {
      const mapped = mapLoginError(error);
      setFormError(mapped.bannerMessage);

      const fieldsWithErrors = Object.entries(mapped.fieldErrors) as Array<
        [LoginFormField, string | undefined]
      >;
      let firstInvalidField: LoginFormField | null = null;
      for (const [field, message] of fieldsWithErrors) {
        if (!message) continue;
        loginForm.setError(field, { type: "server", message });
        if (!firstInvalidField) {
          firstInvalidField = field;
        }
      }

      if (firstInvalidField) {
        loginForm.setFocus(firstInvalidField);
      }
    } finally {
      submittingRef.current = false;
    }
  };

  return (
    <div className="mx-auto w-full max-w-md space-y-6">
      <div>
        <h1 className="mb-2 font-heading text-3xl font-black tracking-tighter text-foreground uppercase">
          BEM-VINDO DE VOLTA!
        </h1>
        <p className="text-sm font-medium text-muted-foreground">
          Acesse sua conta para gerenciar seu elenco e acompanhar a temporada.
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
        onSubmit={loginForm.handleSubmit(onSubmit)}
        className="flex flex-col gap-4"
      >
        <div className="flex flex-col gap-4">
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
                control={loginForm.control}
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
                control={loginForm.control}
                render={({ field }) => (
                  <Input
                    {...field}
                    id={PASSWORD_INPUT_ID}
                    type="password"
                    autoComplete="current-password"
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
              Acessando...
            </>
          ) : (
            "Acessar Conta"
          )}
        </Button>
      </form>

      <AuthSocialButtons dividerLabel="Ou Acesse via" actionPrefix="Login" />

      <p className="pt-4 text-center text-sm text-muted-foreground">
        Ainda não possui uma conta?{" "}
        <Link
          className="rounded-xs font-bold text-secondary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          href={signupHref}
        >
          Criar conta
        </Link>
        .
      </p>

      <AuthFormFooter />
    </div>
  );
}
