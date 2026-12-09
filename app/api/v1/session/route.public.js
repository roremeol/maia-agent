import { NextResponse } from "next/server";
import controller from "infra/controller.js";
import validator from "models/validator.js";
import user from "models/user.js";
import authorization from "models/authorization.js";
import authentication from "models/authentication.js";
import session from "models/session.js";
import {
  UnauthorizedError,
  ValidationError,
  ForbiddenError,
} from "infra/errors.js";
import activation from "models/activation.js";

async function runLocalMiddlewares(request, response) {
  await controller.injectRequestMetadata(request, response);
  await authentication.injectAnonymousOrUser(request, response);
  await controller.logRequest(request, response);
  await authorization.canRequest("create:session", request);
}

async function postValidationHandler(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    throw new ValidationError({
      message: "O corpo da requisição deve ser um JSON válido.",
    });
  }

  const cleanValues = validator(body, {
    email: "required",
    password: "required",
  });

  return cleanValues;
}

export async function POST(request, inResponse) {
  try {
    await runLocalMiddlewares(request, inResponse);

    const cleanBody = await postValidationHandler(request);

    const userTryingToCreate = request.context.user;
    const sessionToBeCreate = cleanBody;

    const secureInputValues = authorization.filterInput(
      userTryingToCreate,
      "create:session",
      sessionToBeCreate,
    );

    // Compress all mismatch errors (email and password) into one single error.
    const storedUser = await user.findOneByEmail(secureInputValues.email);
    try {
      await authentication.comparePasswords(
        secureInputValues.password,
        storedUser.password_hash,
      );
      if (!storedUser.id) {
        throw new UnauthorizedError({ message: "Dados não conferem." });
      }
    } catch (error) {
      if (!(error instanceof UnauthorizedError)) throw error;
      throw new UnauthorizedError({
        message: `Dados não conferem.`,
        action: `Verifique se os dados enviados estão corretos.`,
      });
    }

    if (
      !authorization.can(storedUser, "create:session") &&
      authorization.can(storedUser, "read:activation_token")
    ) {
      await activation.createAndSendActivationEmail(storedUser);
      throw new ForbiddenError({
        message: `O seu usuário ainda não está ativado.`,
        action: `Verifique seu email, pois acabamos de enviar um novo convite de ativação.`,
      });
    }

    if (!authorization.can(storedUser, "create:session")) {
      throw new ForbiddenError({
        message: `Você não possui permissão para fazer login.`,
        action: `Verifique se este usuário possui a feature "create:session".`,
      });
    }

    const sessionObject = await session.create(storedUser.id);

    const secureOutputValues = await authorization.filterOutput(
      storedUser,
      "create:session",
      sessionObject,
    );

    const response = NextResponse.json(secureOutputValues, { status: 201 });

    session.setSessionIdCookieInResponse(sessionObject.token, response);

    return response;
  } catch (error) {
    return controller.onErrorHandler(error, request);
  }
}
