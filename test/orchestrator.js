import retry from "async-retry";
import { faker } from "@faker-js/faker";
import setCookieParser from "set-cookie-parser";

import webserver from "infra/webserver.js";
import database from "infra/database.js";
import migrator from "models/migrator.js";
import activation from "models/activation.js";
import user from "models/user.js";

const WEBSERVER_URL = webserver.host;
const EMAIL_SERVICE_URL = `http://${process.env.EMAIL_HTTP_HOST}:${process.env.EMAIL_HTTP_PORT}`;
const APP_NAME = process.env.APP_NAME || "Dummy APP";
const APP_EMAIL_ACCOUNT = process.env.APP_EMAIL_ACCOUNT || "contato@dummy.app";

async function waitForAllServices() {
  await waitForWebServer();
  await waitForEmailService();

  async function waitForWebServer() {
    return retry(fetchStatusPage, {
      retries: 100,
      maxTimeout: 1000,
    });

    async function fetchStatusPage() {
      const response = await fetch(`${WEBSERVER_URL}/api/v1/status`);

      if (response.status !== 200) {
        throw Error();
      }
    }
  }

  async function waitForEmailService() {
    return retry(fetchStatusPage, {
      retries: 100,
      minTimeout: 10,
      maxTimeout: 1000,
      factor: 1.1,
    });

    async function fetchStatusPage() {
      const response = await fetch(EMAIL_SERVICE_URL);

      if (response.status !== 200) {
        throw Error();
      }
    }
  }
}

async function clearDatabase() {
  await database.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
}

async function runPenddingMigrations() {
  await migrator.runPenddingMigrations();
}

async function clearEmailInbox() {
  const response = await fetch(`${EMAIL_SERVICE_URL}/messages`, {
    method: "DELETE",
  });

  if (response.status !== 204) {
    throw Error();
  }
}

async function getLastEmail() {
  const response = await fetch(`${EMAIL_SERVICE_URL}/messages`);

  if (response.status !== 200) return null;

  const responseBody = await response.json();

  if (!Array.isArray(responseBody) || responseBody.length === 0) return null;

  return responseBody[responseBody.length - 1];
}

async function emailExisists(inEmail) {
  const response = await fetch(`${EMAIL_SERVICE_URL}/messages`);

  if (response.status !== 200) return null;

  const responseBody = await response.json();

  if (!Array.isArray(responseBody) || responseBody.length === 0) return null;

  const result = responseBody.filter(({ recipients }) =>
    recipients.includes(`<${inEmail}>`),
  );

  return result && result.length > 0 && result[0];
}

const usedFake = new Set();

async function createUser(userObject) {
  let username = userObject?.username;
  let email = userObject?.email;

  while (!username) {
    username = faker.internet.username().replace(/[_.-]/g, "").substring(0, 30);

    if (usedFake.has(username)) {
      username = undefined;
    } else {
      usedFake.add(username);
    }
  }

  while (!email) {
    email = faker.internet.email();

    if (usedFake.has(email)) {
      email = undefined;
    } else {
      usedFake.add(email);
    }
  }

  return await user.create({
    username: username?.trim(),
    email: email?.toLowerCase()?.trim(),
    password: userObject?.password || "password",
    description: userObject?.description || "",
  });
}

async function readUser(userObject = {}) {
  return await user.findOneByEmail(userObject?.email || userObject?.username);
}

async function addCapacitiesToUser(userObject, capacities) {
  return await user.addCapacities(userObject.id, capacities);
}

async function removeCapacitiesFromUser(userObject, capacities) {
  return await user.removeCapacities(userObject.id, capacities);
}

async function activateUser(userObject) {
  return await activation.activateUserByUserId(userObject.id);
}

// async function updateUserCreatedAt(loanId, date = "2025-07-09") {
//   const query = {
//     text: `
//       UPDATE
//         users
//       SET
//         created_at = $1
//       WHERE
//         id = $2
//       RETURNING
//         *
//       ;`,
//     values: [date, loanId],
//   };

//   const results = await database.query(query);
//   const newLoan = results.rows[0];

//   return newLoan;
// }

// async function createSession(userObject) {
//   return await session.create(userObject.id);
// }

// async function createRecoveryToken(userObject) {
//   return await recovery.create(userObject);
// }

function parseSetCookies(response) {
  const setCookieHeaderValues = response.headers.get("set-cookie");
  const parsedCookies = setCookieParser.parse(setCookieHeaderValues, {
    map: true,
  });
  return parsedCookies;
}

const orchestrator = {
  waitForAllServices,
  clearDatabase,
  clearEmailInbox,
  runPenddingMigrations,
  getLastEmail,
  emailExisists,
  parseSetCookies,
  WEBSERVER_URL,
  APP_NAME,
  APP_EMAIL_ACCOUNT,

  createUser,
  readUser,
  activateUser,
  addCapacitiesToUser,
  removeCapacitiesFromUser,
};

export default orchestrator;
