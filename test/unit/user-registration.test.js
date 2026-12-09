import {
  createUserService,
  isUserRegistrationConflict,
} from "../../models/user.js";
import { ServiceError, ValidationError } from "../../infra/errors.js";

class FakeRegistrationDatabase {
  queries = [];
  failure;
  async query(query) {
    this.queries.push(query);
    if (this.failure) throw this.failure;
    return { rows: [{ id: "created-user" }], rowCount: 1 };
  }
}

class FakePasswordHasher {
  inputs = [];
  async hash(value) {
    this.inputs.push(value);
    return "server-generated-hash";
  }
}

test("registration inserts only a server-generated hash and server capacities", async () => {
  const database = new FakeRegistrationDatabase();
  const password = new FakePasswordHasher();
  const input = {
    username: "person",
    email: "person@example.com",
    password: "private-password",
    password_hash: "attacker-hash",
    capacities: ["admin"],
  };
  const register = createUserService({ database, password });
  await expect(register(input)).resolves.toEqual({ id: "created-user" });
  expect(password.inputs).toEqual(["private-password"]);
  expect(database.queries).toHaveLength(1);
  expect(database.queries[0].values).toEqual([
    "person",
    "person@example.com",
    "server-generated-hash",
    ["read:activation_token"],
  ]);
  expect(database.queries[0].text).not.toContain("private-password");
  expect(input.password).toBe("private-password");
});

test.each([
  "users_email_case_insensitive_unique",
  "users_username_case_insensitive_unique",
])("%s maps to the same public conflict response", async (constraint) => {
  const database = new FakeRegistrationDatabase();
  database.failure = new ServiceError({
    cause: Object.assign(new Error("private constraint detail"), {
      code: "23505",
      constraint,
    }),
  });
  const register = createUserService({
    database,
    password: new FakePasswordHasher(),
  });
  await expect(
    register({
      username: "person",
      email: "person@example.com",
      password: "secret",
    }),
  ).rejects.toMatchObject({
    name: "ValidationError",
    statusCode: 400,
    message: "Não foi possível concluir o cadastro com os dados informados.",
    action: "Confira os dados informados e tente novamente.",
  });
});

test("unrelated database failures retain their service error", async () => {
  const database = new FakeRegistrationDatabase();
  const failure = new ServiceError({
    cause: Object.assign(new Error("private detail"), {
      code: "23505",
      constraint: "another_unique_constraint",
    }),
  });
  database.failure = failure;
  const register = createUserService({
    database,
    password: new FakePasswordHasher(),
  });
  await expect(
    register({
      username: "person",
      email: "person@example.com",
      password: "secret",
    }),
  ).rejects.toBe(failure);
  expect(isUserRegistrationConflict(failure)).toBe(false);
});

test("duplicate detection requires the expected PostgreSQL code and constraint", () => {
  expect(isUserRegistrationConflict(new ValidationError({}))).toBe(false);
  expect(
    isUserRegistrationConflict({
      code: "23505",
      constraint: "users_email_case_insensitive_unique",
    }),
  ).toBe(true);
});
