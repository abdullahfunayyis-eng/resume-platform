import { describe, expect, it } from "vitest";
import {
  fieldErrors,
  mapSupabaseError,
  resetPasswordSchema,
  safeNextPath,
  signInSchema,
  signUpSchema,
} from "./validation";

const validSignUp = {
  fullName: "عبدالله",
  email: "  User@Example.com ",
  password: "secret123",
  confirmPassword: "secret123",
  acceptTerms: "on",
};

describe("signUpSchema", () => {
  it("accepts valid input and normalises the email", () => {
    const r = signUpSchema.safeParse(validSignUp);
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.email).toBe("user@example.com");
  });

  it("accepts Arabic letters in passwords", () => {
    expect(signUpSchema.safeParse({ ...validSignUp, password: "كلمةسر12", confirmPassword: "كلمةسر12" }).success).toBe(true);
  });

  it("rejects short, letter-only and number-only passwords", () => {
    for (const pw of ["abc12", "abcdefghij", "1234567890"]) {
      const r = signUpSchema.safeParse({ ...validSignUp, password: pw, confirmPassword: pw });
      expect(r.success).toBe(false);
      if (!r.success) expect(fieldErrors(r.error).password).toMatch(/passwordTooShort|passwordWeak/);
    }
  });

  it("requires matching passwords and accepted terms", () => {
    const r = signUpSchema.safeParse({ ...validSignUp, confirmPassword: "other123", acceptTerms: undefined });
    expect(r.success).toBe(false);
    if (!r.success) {
      const e = fieldErrors(r.error);
      expect(e.acceptTerms).toBe("termsRequired");
    }
    const m = signUpSchema.safeParse({ ...validSignUp, confirmPassword: "other123" });
    expect(m.success).toBe(false);
    if (!m.success) expect(fieldErrors(m.error).confirmPassword).toBe("passwordMismatch");
  });

  it("rejects bad emails", () => {
    const r = signUpSchema.safeParse({ ...validSignUp, email: "not-an-email" });
    expect(r.success).toBe(false);
    if (!r.success) expect(fieldErrors(r.error).email).toBe("invalidEmail");
  });
});

describe("signInSchema / resetPasswordSchema", () => {
  it("requires both fields", () => {
    const r = signInSchema.safeParse({ email: "", password: "" });
    expect(r.success).toBe(false);
    if (!r.success) {
      const e = fieldErrors(r.error);
      expect(e.email).toBe("required");
      expect(e.password).toBe("required");
    }
  });

  it("validates new password on reset", () => {
    expect(resetPasswordSchema.safeParse({ password: "newpass99", confirmPassword: "newpass99" }).success).toBe(true);
    expect(resetPasswordSchema.safeParse({ password: "newpass99", confirmPassword: "x" }).success).toBe(false);
  });
});

describe("mapSupabaseError", () => {
  it("maps known codes and hides unknown ones", () => {
    expect(mapSupabaseError({ code: "invalid_credentials" })).toBe("invalidCredentials");
    expect(mapSupabaseError({ code: "email_not_confirmed" })).toBe("emailNotConfirmed");
    expect(mapSupabaseError({ code: "over_email_send_rate_limit" })).toBe("rateLimited");
    expect(mapSupabaseError({ status: 429 })).toBe("rateLimited");
    expect(mapSupabaseError({ code: "something_new", message: "internal detail" })).toBe("unknown");
  });
});

describe("safeNextPath", () => {
  it("allows same-site relative paths", () => {
    expect(safeNextPath("/ar/dashboard", "/ar")).toBe("/ar/dashboard");
    expect(safeNextPath("/en/resumes?x=1", "/en")).toBe("/en/resumes?x=1");
  });

  it("blocks open redirects and junk", () => {
    for (const bad of ["https://evil.com", "//evil.com", "/\\evil.com", "javascript:alert(1)", "", null, 42, "/a\nb"]) {
      expect(safeNextPath(bad, "/ar")).toBe("/ar");
    }
  });
});

describe("combined errors", () => {
  it("reports a weak password and a mismatch together", () => {
    const r = signUpSchema.safeParse({ ...validSignUp, password: "abcdefgh", confirmPassword: "abcdefgx" });
    expect(r.success).toBe(false);
    if (!r.success) {
      const e = fieldErrors(r.error);
      expect(e.password).toBe("passwordWeak");
      expect(e.confirmPassword).toBe("passwordMismatch");
    }
  });
});
