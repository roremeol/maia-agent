import { version as uuidVersion } from "uuid";

import orchestrator from "test/orchestrator.js";
import password from "models/password.js";

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  await orchestrator.clearDatabase();
  await orchestrator.runPenddingMigrations();
  await orchestrator.clearEmailInbox();
});

describe("POST to /api/v1/users", () => {
  describe("Anonymous user", () => {
    test("Trying to create a new user", async () => {
      const email = "ValidUser@email.com";

      const response = await fetch(
        `${orchestrator.WEBSERVER_URL}/api/v1/users`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            username: "ValidUser",
            email,
            password: "12345678",
          }),
        },
      );

      expect(response.headers.get("cache-control")).toBe(
        "no-cache, no-store, max-age=0, must-revalidate",
      );
      expect(response.status).toBe(200);

      const responseBody = await response.json();

      expect(responseBody).toEqual({
        id: responseBody.id,
        username: "ValidUser",
        capacities: ["read:activation_token"],
        created_at: responseBody.created_at,
        updated_at: responseBody.updated_at,
      });

      const createdUser = await orchestrator.readUser({ email });
      const passwordIsValid = await password.compare(
        "12345678",
        createdUser.password_hash,
      );
      const passwordIsInvalid = await password.compare(
        "87654321",
        createdUser.password_hash,
      );

      expect(uuidVersion(responseBody.id)).toBe(4);
      expect(responseBody.capacities).toEqual(createdUser.capacities);
      expect(Date.parse(responseBody.created_at)).not.toBeNaN();
      expect(responseBody.created_at).toEqual(
        createdUser.created_at.toISOString(),
      );
      expect(Date.parse(responseBody.updated_at)).not.toBeNaN();
      expect(responseBody.updated_at).toEqual(
        createdUser.updated_at.toISOString(),
      );
      expect(createdUser.email).toBe(email.toLowerCase());
      expect(passwordIsValid).toBe(true);
      expect(passwordIsInvalid).toBe(false);

      // const returnedEmail = await orchestrator.getLastEmail();

      // expect(returnedEmail).toEqual({
      //   id: returnedEmail.id,
      //   sender: `<contato@grio.club>`,
      //   recipients: [`<${createdUser.email}>`],
      //   subject: "Ative seu cadastro no Griô",
      //   size: returnedEmail.size,
      //   created_at: returnedEmail.created_at,
      // });
    });

    test('With duplicated "email"', async () => {
      const response1 = await fetch(
        `${orchestrator.WEBSERVER_URL}/api/v1/users`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            username: "emailduplicado",
            email: "emailduplicado@email.com",
            password: "12345678",
          }),
        },
      );

      expect(response1.status).toBe(200);

      const response2 = await fetch(
        `${orchestrator.WEBSERVER_URL}/api/v1/users`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            username: "emailduplicado2",
            email: "Emailduplicado@email.com",
            password: "12345678",
          }),
        },
      );

      expect(response2.status).toBe(400);

      const response2Body = await response2.json();

      expect(response2Body).toEqual({
        name: "ValidationError",
        message:
          "Não foi possível concluir o cadastro com os dados informados.",
        action: "Confira os dados informados e tente novamente.",
        status_code: 400,
      });
    });

    test('With duplicated "username"', async () => {
      const response1 = await fetch(
        `${orchestrator.WEBSERVER_URL}/api/v1/users`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            username: "usernameduplicado",
            email: "usernameduplicado@email.com",
            password: "12345678",
          }),
        },
      );

      expect(response1.status).toBe(200);

      const response2 = await fetch(
        `${orchestrator.WEBSERVER_URL}/api/v1/users`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            username: "Usernameduplicado",
            email: "usernameduplicado2@email.com",
            password: "12345678",
          }),
        },
      );

      expect(response2.status).toBe(400);

      const response2Body = await response2.json();

      expect(response2Body).toEqual({
        name: "ValidationError",
        message:
          "Não foi possível concluir o cadastro com os dados informados.",
        action: "Confira os dados informados e tente novamente.",
        status_code: 400,
      });
    });

    test("Concurrent registrations with the same email create only one account", async () => {
      const email = "concurrent@example.com";
      const responses = await Promise.all(
        ["concurrentA", "concurrentB"].map((username) =>
          fetch(`${orchestrator.WEBSERVER_URL}/api/v1/users`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username, email, password: "12345678" }),
          }),
        ),
      );
      expect(responses.map(({ status }) => status).sort()).toEqual([200, 400]);
      const duplicate = responses.find(({ status }) => status === 400);
      expect(await duplicate.json()).toMatchObject({
        name: "ValidationError",
        message:
          "Não foi possível concluir o cadastro com os dados informados.",
      });
    });

    test("Ignores client-supplied hash and capacities", async () => {
      const email = "spoofed-fields@example.com";
      const response = await fetch(
        `${orchestrator.WEBSERVER_URL}/api/v1/users`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            username: "spoofedFields",
            email,
            password: "abcdef",
            password_hash: "attacker-controlled-hash",
            capacities: ["admin"],
          }),
        },
      );
      expect(response.status).toBe(200);
      const responseBody = await response.json();
      const createdUser = await orchestrator.readUser({ email });
      expect(responseBody).not.toHaveProperty("password_hash");
      expect(responseBody.capacities).toEqual(["read:activation_token"]);
      expect(createdUser.capacities).toEqual(["read:activation_token"]);
      expect(createdUser.password_hash).not.toBe("attacker-controlled-hash");
      expect(await password.compare("abcdef", createdUser.password_hash)).toBe(
        true,
      );
    });

    test("Trims a six-character password before hashing", async () => {
      const email = "trimmed-password@example.com";
      const response = await fetch(
        `${orchestrator.WEBSERVER_URL}/api/v1/users`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            username: "trimmedPassword",
            email,
            password: "  abcdef  ",
          }),
        },
      );
      expect(response.status).toBe(200);
      const createdUser = await orchestrator.readUser({ email });
      expect(await password.compare("abcdef", createdUser.password_hash)).toBe(
        true,
      );
      expect(
        await password.compare("  abcdef  ", createdUser.password_hash),
      ).toBe(false);
    });

    test("Rejects missing password and multibyte passwords over 72 bytes", async () => {
      for (const input of [
        { username: "missingPassword", email: "missing@example.com" },
        {
          username: "oversizedPassword",
          email: "oversized@example.com",
          password: "é".repeat(37),
        },
      ]) {
        const response = await fetch(
          `${orchestrator.WEBSERVER_URL}/api/v1/users`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(input),
          },
        );
        expect(response.status).toBe(400);
        expect(await response.json()).toMatchObject({
          name: "ValidationError",
        });
        expect(await orchestrator.readUser({ email: input.email })).toEqual({});
      }
    });

    test("Malformed JSON receives a validation error", async () => {
      const response = await fetch(
        `${orchestrator.WEBSERVER_URL}/api/v1/users`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: '{"username":',
        },
      );
      expect(response.status).toBe(400);
      expect(await response.json()).toMatchObject({
        name: "ValidationError",
        message: "O corpo da requisição deve ser um JSON válido.",
      });
    });

    test("SQL metacharacters in a valid password are stored only as a hash", async () => {
      const email = "sql-password@example.com";
      const submittedPassword = "abc'; DROP TABLE users;--";
      const response = await fetch(
        `${orchestrator.WEBSERVER_URL}/api/v1/users`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            username: "sqlPassword",
            email,
            password: submittedPassword,
          }),
        },
      );
      expect(response.status).toBe(200);
      const createdUser = await orchestrator.readUser({ email });
      expect(
        await password.compare(submittedPassword, createdUser.password_hash),
      ).toBe(true);
    });

    test("With ivalid email", async () => {
      const response = await fetch(
        `${orchestrator.WEBSERVER_URL}/api/v1/users`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            username: "ROREMEOL",
            email: "ROREMEOL@@email.com",
            password: "12345678",
          }),
        },
      );
      expect(response.status).toBe(400);

      const responseBody = await response.json();

      expect(responseBody).toEqual({
        name: "ValidationError",
        message: responseBody.message,
        action: "Ajuste os dados enviados e tente novamente.",
        status_code: 400,
      });
    });

    test('With "username", "email" and "password" length grater than db field length', async () => {
      const response1 = await fetch(
        `${orchestrator.WEBSERVER_URL}/api/v1/users`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            username:
              "ROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOL",
            email: "ROREMEOL@email.com",
            password: "12345678",
          }),
        },
      );
      expect(response1.status).toBe(400);

      const response1Body = await response1.json();

      expect(response1Body).toEqual({
        name: "ValidationError",
        message: response1Body.message,
        action: "Ajuste os dados enviados e tente novamente.",
        status_code: 400,
      });

      const response2 = await fetch(
        `${orchestrator.WEBSERVER_URL}/api/v1/users`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            username: "ROREMEOL",
            email:
              "ROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOL@email.com",
            password: "12345678",
          }),
        },
      );
      expect(response2.status).toBe(400);

      const response2Body = await response2.json();

      expect(response2Body).toEqual({
        name: "ValidationError",
        message: response2Body.message,
        action: "Ajuste os dados enviados e tente novamente.",
        status_code: 400,
      });

      const response3 = await fetch(
        `${orchestrator.WEBSERVER_URL}/api/v1/users`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            username: "ROREMEOL",
            email: "ROREMEOL@email.com",
            password:
              "12345678ROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOLROREMEOL",
          }),
        },
      );
      expect(response3.status).toBe(400);

      const response3Body = await response3.json();

      expect(response3Body).toEqual({
        name: "ValidationError",
        message: response3Body.message,
        action: "Ajuste os dados enviados e tente novamente.",
        status_code: 400,
      });
    });

    test('With "username" as sql injection', async () => {
      const response = await fetch(
        `${orchestrator.WEBSERVER_URL}/api/v1/users`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            username: "/*!80027 10*/",
            email: "ROREMEOL2@email.com",
            password: "12345678/*!80027 10*/",
          }),
        },
      );
      expect(response.status).toBe(400);

      const responseBody = await response.json();

      expect(responseBody).toEqual({
        name: "ValidationError",
        message: responseBody.message,
        action: "Ajuste os dados enviados e tente novamente.",
        status_code: 400,
      });
    });
  });
});
