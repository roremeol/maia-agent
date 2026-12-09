import password from "models/password.js";
import { UnauthorizedError, ForbiddenError } from "infra/errors.js";
import session from "models/session.js";
import accessToken from "models/access-token.js";
import authorization from "models/authorization.js";
import validator from "models/validator.js";
import user from "models/user.js";

// A fixed bcrypt hash keeps nonexistent accounts on the same verification path.
const DUMMY_PASSWORD_HASH =
  "$2b$14$5CpAE7b0an/sg4BTdo/yV.L0fxm9qL8i3mAGDTE42ANGVSze4oIK6";

async function hashPassword(unhashedPassword) {
  return await password.hash(unhashedPassword);
}

async function comparePasswords(providedPassword, storedPassword) {
  const passwordMatches = await password.compare(
    providedPassword,
    storedPassword || DUMMY_PASSWORD_HASH,
  );

  if (!passwordMatches) {
    throw new UnauthorizedError({
      message: `A senha informada não confere com a senha do usuário.`,
      action: `Verifique se a senha informada está correta e tente novamente.`,
    });
  }
}

async function injectAnonymousOrUser(request, response, next, options = {}) {
  const authorizationHeader =
    request.headers?.get?.("authorization") ?? request.headers?.authorization;
  if (authorizationHeader) {
    const cleanAuthorization = validator(
      { authorization: authorizationHeader },
      {
        authorization: "required",
      },
    );
    let url = "";
    try {
      url = request.url.match(/^[^?#]*?(?=\?|#|$)/)[0];
      // eslint-disable-next-line no-empty
    } catch (e) {}

    if (/^Bearer\s[\w-]{10,}$/g.test(cleanAuthorization.authorization)) {
      const token_id = cleanAuthorization.authorization.replace(
        /^Bearer\s/,
        "",
      );

      await injectAuthorizatedUser(token_id, request, options);
      if (next) {
        return next();
      } else {
        return;
      }
    } else if (
      /^Basic\s[\w=+/]{5,}$/g.test(cleanAuthorization.authorization) &&
      ["/api/v1/store/books-feed"].includes(url)
    ) {
      const base64Credentials = cleanAuthorization.authorization.replace(
        /^Basic\s/,
        "",
      );
      const [user, pass] = Buffer.from(base64Credentials, "base64")
        .toString("utf-8")
        .split(":");

      if (
        user === `${process.env.FEED_USER}` &&
        pass === `${process.env.FEED_PASS}`
      ) {
        injectBookFeedUser(request);
        if (next) {
          return next();
        } else {
          return;
        }
      }
    }
  }

  if (session.readSessionTokenFromRequest(request)) {
    await injectAuthenticatedUser(request, response, options);
    if (next) {
      return next();
    } else {
      return;
    }
  } else {
    injectAnonymousUser(request);
    if (next) {
      return next();
    } else {
      return;
    }
  }

  async function injectAuthorizatedUser(token_id, request, options = {}) {
    const accessTokenObject = await accessToken.findOneByTokenId(token_id);

    if (!accessTokenObject?.id) {
      throw new UnauthorizedError({
        message: `A credencial passada é inválida`,
        action: `Verifique se o "Authorization" foi informada corretamente.`,
      });
    }

    const userObject = await user.findOneById(
      accessTokenObject.created_by,
      options,
    );

    if (!authorization.can(userObject, "read:session")) {
      throw new ForbiddenError({
        message: `Você não possui permissão para executar esta ação.`,
        action: `Verifique se este usuário já ativou a sua conta e recebeu a feature "read:session".`,
      });
    }

    if (!accessTokenObject.scope.includes(request.url)) {
      throw new ForbiddenError({
        message: `Você não possui permissão para executar esta ação.`,
        action: `Verifique se o "scope" do usuário permite esta ação.`,
      });
    }

    const sessionObject = await session.create(userObject.id);

    request.context = {
      ...request.context,
      user: userObject,
      session: sessionObject,
    };
  }

  async function injectAuthenticatedUser(request, response, options = {}) {
    const sessionObject = await session.findOneValidFromRequest(
      request,
      response,
    );
    const userObject = await user.findOneById(sessionObject.user_id, options);

    if (!authorization.can(userObject, "read:session")) {
      throw new ForbiddenError({
        message: `Você não possui permissão para executar esta ação.`,
        action: `Verifique se este usuário já ativou a sua conta e recebeu a feature "read:session".`,
      });
    }

    request.context = {
      ...request.context,
      user: userObject,
      session: sessionObject,
    };
  }

  function injectAnonymousUser(request) {
    const anonymousUser = user.createAnonymous();
    request.context = {
      ...request.context,
      user: anonymousUser,
    };
  }

  function injectBookFeedUser(request) {
    const anonymousUser = user.createAnonymous();
    request.context = {
      ...request.context,
      user: {
        ...anonymousUser,
        features: ["read:books:for_sale"],
      },
    };
  }
}

async function getSessionUserFromContext(ctx) {
  const { req: request, res: response } = ctx || {};

  await injectAuthenticatedUser(request, response);

  return request;

  async function injectAuthenticatedUser(request, response, options = {}) {
    const sessionObject = await session.findOneValidFromRequest(
      request,
      response,
    );
    const userObject = await user.findOneById(sessionObject.user_id, options);

    if (!authorization.can(userObject, "read:session")) {
      throw new ForbiddenError({
        message: `Você não possui permissão para executar esta ação.`,
        action: `Verifique se este usuário já ativou a sua conta e recebeu a feature "read:session".`,
      });
    }

    request.context = {
      ...(request.context || {}),
      user: userObject,
      session: sessionObject,
    };
  }
}

export default Object.freeze({
  hashPassword,
  comparePasswords,
  injectAnonymousOrUser,
  getSessionUserFromContext,
});
