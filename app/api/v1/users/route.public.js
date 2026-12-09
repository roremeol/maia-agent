import { NextResponse } from "next/server";
import controller from "infra/controller.js";
import validator from "models/validator.js";
import user from "models/user.js";
import authorization from "models/authorization.js";
import authentication from "models/authentication.js";
import cacheControl from "models/cache-control.js";
import { ValidationError } from "infra/errors.js";
// import activation from "models/activation.js";

async function runLocalMiddlewares(request, response) {
  await controller.injectRequestMetadata(request, response);
  await authentication.injectAnonymousOrUser(request, response);
  await controller.logRequest(request, response);
}

async function postValidationHandler(request) {
  // Extrai o body da requisição Web padrão
  let body;
  try {
    body = await request.json();
  } catch {
    throw new ValidationError({
      message: "O corpo da requisição deve ser um JSON válido.",
    });
  }

  const cleanValues = validator(body, {
    username: "required",
    email: "required",
    password: "required",
  });

  // Retorna os dados limpos para serem injetados no fluxo
  return cleanValues;
}

export async function POST(request, inResponse) {
  try {
    await runLocalMiddlewares(request, inResponse);

    const cleanBody = await postValidationHandler(request);

    // // 3. Regra de negócio (antigo postHandler)
    const userTryingToCreate = request.context.user;
    const userToBeCreate = cleanBody;

    const secureInputValues = authorization.filterInput(
      userTryingToCreate,
      "create:user",
      userToBeCreate,
    );

    const newUser = await user.create(secureInputValues);

    // await activation.createAndSendActivationEmail(newUser);

    const secureOutputUser = authorization.filterOutput(
      newUser,
      "read:user",
      newUser,
    );

    const response = NextResponse.json(secureOutputUser, { status: 200 });

    cacheControl.noCache(response);

    return response;
  } catch (error) {
    return controller.onErrorHandler(error, request);
  }
}
