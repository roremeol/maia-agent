import { version as uuidVersion } from "uuid";
import orchestrator from "test/orchestrator.js";
import session from "models/session.js";

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  await orchestrator.clearDatabase();
  await orchestrator.runPenddingMigrations();
  await orchestrator.clearEmailInbox();
});

describe("POST to /api/v1/session", () => {
  describe("Anonymous user", () => {
    test("Using a valid email and password", async () => {
      const userObject = {
        email: "emailToBeFoundAndAccepted-2@email.com",
        password: "ValidPassword",
      };

      const defaultUser = await orchestrator.createUser(userObject);
      await orchestrator.activateUser(defaultUser);

      const response = await fetch(
        `${orchestrator.WEBSERVER_URL}/api/v1/session`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(userObject),
        },
      );
      expect(response.status).toBe(201);

      const responseBody = await response.json();

      expect(responseBody).not.toHaveProperty("token");
      expect(uuidVersion(responseBody.id)).toBe(4);
      expect(Date.parse(responseBody.expires_at)).not.toBeNaN();
      expect(Date.parse(responseBody.created_at)).not.toBeNaN();
      expect(Date.parse(responseBody.updated_at)).not.toBeNaN();

      const sessionObjectInDatabase = await session.findOneById(
        responseBody.id,
      );
      expect(sessionObjectInDatabase.user_id).toBe(defaultUser.id);

      const parsedCookiesFromResponse = orchestrator.parseSetCookies(response);
      expect(parsedCookiesFromResponse.session_id).toMatchObject({
        name: "session_id",
        value: sessionObjectInDatabase.token,
        maxAge: 60 * 60 * 24 * 30,
        path: "/",
        httpOnly: true,
        sameSite: "Lax",
      });
      expect(parsedCookiesFromResponse.session_id.value).toHaveLength(96);

      const authenticatedRequest = {
        cookies: {
          get: (name) => parsedCookiesFromResponse[name],
        },
      };
      const activeSession = await session.findOneValidFromRequest(
        authenticatedRequest,
        { headers: new Headers() },
      );
      expect(activeSession.id).toBe(responseBody.id);

      await session.expireById(responseBody.id);
      await expect(
        session.findOneValidFromRequest(authenticatedRequest, {
          headers: new Headers(),
        }),
      ).rejects.toMatchObject({ statusCode: 401 });
    });

    test("Using a invalid user credentials", async () => {
      const response = await fetch(
        `${orchestrator.WEBSERVER_URL}/api/v1/session`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: "emailNotFound@email.com",
            password: "NotFoundPassword",
          }),
        },
      );
      expect(response.status).toBe(401);

      const responseBody = await response.json();

      expect(responseBody).toEqual({
        name: "UnauthorizedError",
        message: "Dados não conferem.",
        action: "Verifique se os dados enviados estão corretos.",
        status_code: 401,
      });
    });

    test("Using a valid email and password, but wrong password", async () => {
      const defaultUser = await orchestrator.createUser({
        email: "wrongpassword@email.com",
        password: "wrongpassword",
      });
      await orchestrator.activateUser(defaultUser);

      const response = await fetch(
        `${orchestrator.WEBSERVER_URL}/api/v1/session`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: "wrongpassword@email.com",
            password: "IFORGOTMYPASSWORD",
          }),
        },
      );
      expect(response.status).toBe(401);

      const responseBody = await response.json();

      expect(responseBody).toEqual({
        name: "UnauthorizedError",
        message: "Dados não conferem.",
        action: "Verifique se os dados enviados estão corretos.",
        status_code: 401,
      });
    });

    test("Using a valid email and password, but wrong email", async () => {
      const defaultUser = await orchestrator.createUser({
        email: "wrongemail@gmail.com",
        username: "wrongEmailSessionUser",
        password: "wrongemail",
      });
      await orchestrator.activateUser(defaultUser);

      const response = await fetch(
        `${orchestrator.WEBSERVER_URL}/api/v1/session`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: "IFORGOTMYEMAIL@gmail.com",
            password: "wrongemail",
          }),
        },
      );
      expect(response.status).toBe(401);

      const responseBody = await response.json();

      expect(responseBody).toEqual({
        name: "UnauthorizedError",
        message: "Dados não conferem.",
        action: "Verifique se os dados enviados estão corretos.",
        status_code: 401,
      });
    });

    test("Using a valid password, but without email", async () => {
      const response = await fetch(
        `${orchestrator.WEBSERVER_URL}/api/v1/session`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            password: "validPassword",
          }),
        },
      );
      expect(response.status).toBe(400);

      const responseBody = await response.json();

      expect(responseBody).toEqual({
        name: "ValidationError",
        message: '"email" é um campo obrigatório.',
        action: "Ajuste os dados enviados e tente novamente.",
        status_code: 400,
      });
    });

    test("Using a valid password, but empty email", async () => {
      const response = await fetch(
        `${orchestrator.WEBSERVER_URL}/api/v1/session`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: "",
            password: "validPassword",
          }),
        },
      );
      expect(response.status).toBe(400);

      const responseBody = await response.json();

      expect(responseBody).toEqual({
        name: "ValidationError",
        message: '"email" não pode estar em branco.',
        action: "Ajuste os dados enviados e tente novamente.",
        status_code: 400,
      });
    });

    test("Using a valid password, but email using number type", async () => {
      const response = await fetch(
        `${orchestrator.WEBSERVER_URL}/api/v1/session`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: 12345,
            password: "validPassword",
          }),
        },
      );
      expect(response.status).toBe(400);

      const responseBody = await response.json();

      expect(responseBody).toEqual({
        name: "ValidationError",
        message: '"email" deve ser do tipo String.',
        action: "Ajuste os dados enviados e tente novamente.",
        status_code: 400,
      });
    });

    test("Using a valid email, but without password", async () => {
      const response = await fetch(
        `${orchestrator.WEBSERVER_URL}/api/v1/session`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: "ValidEmail@gmail.com",
          }),
        },
      );
      expect(response.status).toBe(400);

      const responseBody = await response.json();

      expect(responseBody).toEqual({
        name: "ValidationError",
        message: '"password" é um campo obrigatório.',
        action: "Ajuste os dados enviados e tente novamente.",
        status_code: 400,
      });
    });

    test("Using a valid email, but empty password", async () => {
      const response = await fetch(
        `${orchestrator.WEBSERVER_URL}/api/v1/session`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: "ValidEmail@gmail.com",
            password: "",
          }),
        },
      );
      expect(response.status).toBe(400);

      const responseBody = await response.json();

      expect(responseBody).toEqual({
        name: "ValidationError",
        message: '"password" não pode estar em branco.',
        action: "Ajuste os dados enviados e tente novamente.",
        status_code: 400,
      });
    });

    test("Using a valid email, but number type password", async () => {
      const response = await fetch(
        `${orchestrator.WEBSERVER_URL}/api/v1/session`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: "ValidEmail@gmail.com",
            password: 12345678,
          }),
        },
      );
      expect(response.status).toBe(400);

      const responseBody = await response.json();

      expect(responseBody).toEqual({
        name: "ValidationError",
        message: '"password" deve ser do tipo String.',
        action: "Ajuste os dados enviados e tente novamente.",
        status_code: 400,
      });
    });

    test("Using a valid email, but small password", async () => {
      const response = await fetch(
        `${orchestrator.WEBSERVER_URL}/api/v1/session`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: "SmallPass@gmail.com",
            password: "123",
          }),
        },
      );
      expect(response.status).toBe(400);

      const responseBody = await response.json();

      expect(responseBody).toEqual({
        name: "ValidationError",
        message: '"password" deve conter no mínimo 6 caracteres.',
        action: "Ajuste os dados enviados e tente novamente.",
        status_code: 400,
      });
    });

    test("Using a valid email, but too long password", async () => {
      const response = await fetch(
        `${orchestrator.WEBSERVER_URL}/api/v1/session`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: "ValidEmail@gmail.com",
            password:
              "73characterssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssss",
          }),
        },
      );
      expect(response.status).toBe(400);

      const responseBody = await response.json();

      expect(responseBody).toEqual({
        name: "ValidationError",
        message: '"password" deve conter no máximo 72 bytes.',
        action: "Ajuste os dados enviados e tente novamente.",
        status_code: 400,
      });
    });

    test("Sending a blank body", async () => {
      const response = await fetch(
        `${orchestrator.WEBSERVER_URL}/api/v1/session`,
        {
          method: "POST",
        },
      );

      expect(response.status).toBe(400);

      const responseBody = await response.json();

      expect(responseBody).toEqual({
        name: "ValidationError",
        message: "O corpo da requisição deve ser um JSON válido.",
        action: "Ajuste os dados enviados e tente novamente.",
        status_code: 400,
      });
    });

    test('Using a valid email and password, but user lost the feature "create:session"', async () => {
      const defaultUser = await orchestrator.createUser({
        email: "emailToBeFoundAndLostFeature@email.com",
        username: "limitedSessionUser",
        password: "ValidPassword",
      });

      await orchestrator.activateUser(defaultUser);
      await orchestrator.removeCapacitiesFromUser(defaultUser, [
        "create:session",
      ]);

      const response = await fetch(
        `${orchestrator.WEBSERVER_URL}/api/v1/session`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: "emailToBeFoundAndLostFeature@email.com",
            password: "ValidPassword",
          }),
        },
      );
      expect(response.status).toBe(403);

      const responseBody = await response.json();

      expect(responseBody).toEqual({
        name: "ForbiddenError",
        message: "Você não possui permissão para fazer login.",
        action: 'Verifique se este usuário possui a feature "create:session".',
        status_code: 403,
      });
    });

    test("Using a valid email and password but without proper activation", async () => {
      await orchestrator.createUser({
        email: "emailToBeFoundButNotActivated@email.com",
        username: "inactiveSessionUser",
        password: "ValidPassword",
      });

      const response = await fetch(
        `${orchestrator.WEBSERVER_URL}/api/v1/session`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: "emailToBeFoundButNotActivated@email.com",
            password: "ValidPassword",
          }),
        },
      );
      expect(response.status).toBe(403);

      const responseBody = await response.json();

      expect(responseBody).toEqual({
        name: "ForbiddenError",
        message: "O seu usuário ainda não está ativado.",
        action:
          "Verifique seu email, pois acabamos de enviar um novo convite de ativação.",
        status_code: 403,
      });
    });
  });
});
