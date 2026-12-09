import validator from "../../models/validator.js";
import { ValidationError } from "../../infra/errors.js";

test("registration accepts six characters and trims accidental edge spaces", () => {
  expect(
    validator({ password: "  abcdef  " }, { password: "required" }),
  ).toEqual({
    password: "abcdef",
  });
  expect(
    validator(
      { current_password: " abcdef " },
      { current_password: "required" },
    ),
  ).toEqual({ current_password: "abcdef" });
});

test("registration rejects passwords shorter than six characters without retaining plaintext", () => {
  const secret = "abcde";
  let failure;
  try {
    validator({ password: secret }, { password: "required" });
  } catch (error) {
    failure = error;
  }
  expect(failure).toBeInstanceOf(ValidationError);
  expect(failure.cause).toBeUndefined();
  expect(failure.message).not.toContain(secret);
});

test("password limit applies to UTF-8 bytes after trimming", () => {
  const withinLimit = "é".repeat(36);
  const overLimit = "é".repeat(37);
  expect(
    validator({ password: withinLimit }, { password: "required" }),
  ).toEqual({
    password: withinLimit,
  });
  let failure;
  try {
    validator({ password: ` ${overLimit} ` }, { password: "required" });
  } catch (error) {
    failure = error;
  }
  expect(failure).toBeInstanceOf(ValidationError);
  expect(failure.message).toContain("72 bytes");
  expect(failure.message).not.toContain(overLimit);
  expect(failure.cause).toBeUndefined();
  expect(() =>
    validator(
      { current_password: overLimit },
      { current_password: "required" },
    ),
  ).toThrow(ValidationError);
});

test("invalid account fields do not retain a valid password in the validation cause", () => {
  let failure;
  try {
    validator(
      { username: "!", password: "private-secret" },
      { username: "required", password: "required" },
    );
  } catch (error) {
    failure = error;
  }
  expect(failure).toBeInstanceOf(ValidationError);
  expect(failure.cause).toBeUndefined();
  expect(JSON.stringify(failure)).not.toContain("private-secret");
});
