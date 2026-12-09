import { ValidationError, ForbiddenError } from "infra/errors";
import validator from "models/validator.js";

const availablecapacities = [
  // USER
  "update:password",
  "create:user",
  "read:user",

  // ACTIVATION_TOKEN
  "read:activation_token",

  // RECOVERY_TOKEN
  "create:recovery_token:username",
  "read:recovery_token",

  // EMAIL_CONFIRMATION_TOKEN
  "read:email_confirmation_token",

  // SESSION
  "create:session",
  "read:session",
];

function can(user, capacities, resource) {
  validateUser(user);
  validatecapacities(capacities);

  if (!user.capacities.includes(capacities)) return false;

  switch (capacities) {
    case "update:user":
      return resource?.id && user.id === resource.id;

    case "update:content":
      return (
        (resource?.owner_id && user.id === resource.owner_id) ||
        user.capacities.includes("update:content:others")
      );
  }

  if (!resource) return true;

  return false;
}

// eslint-disable-next-line no-unused-vars
function filterInput(user, capacities, input, target) {
  validateUser(user);
  validatecapacities(capacities);
  validateInput(input);

  let filteredInputValues = {};

  if (capacities === "update:password" && can(user, capacities)) {
    filteredInputValues = {
      current_password: input.current_password,
      password: input.password,
    };
  }

  if (capacities === "read:comment:self" && can(user, capacities)) {
    filteredInputValues = { commenter: user.id, book: input.book };
  }
  if (capacities === "update:comment:self" && can(user, capacities)) {
    filteredInputValues = {
      commenter: user.id,
      review: input.review,
      comment: input.comment,
    };
  }

  if (capacities === "create:session" && can(user, capacities)) {
    filteredInputValues = {
      email: input.email,
      password: input.password,
    };
  }

  if (capacities === "create:user" && can(user, capacities)) {
    filteredInputValues = {
      username: input.username,
      email: input.email,
      password: input.password,
    };
  }

  if (capacities === "read:user") {
    filteredInputValues = input === "myself" ? user?.username || input : input;
  }

  if (capacities === "read:activation_token" && can(user, capacities)) {
    filteredInputValues = {
      tokenId: input.token_id,
    };
  }

  // Force the clean up of "undefined" values
  return JSON.parse(JSON.stringify(filteredInputValues));
}

function filterOutput(user, capacities, output) {
  validateUser(user);
  validatecapacities(capacities);
  validateOutput(output);

  let filteredOutputValues = {};

  if (capacities === "update:password" && can(user, capacities)) {
    filteredOutputValues = { message: output.message };
  }

  if (capacities === "create:session" && can(user, capacities)) {
    if (user.id && output.user_id && user.id === output.user_id) {
      filteredOutputValues = {
        id: output.id,
        expires_at: output.expires_at,
        created_at: output.created_at,
        updated_at: output.updated_at,
      };
    }
  }

  if (capacities === "read:session" && can(user, capacities)) {
    if (user.id && output.user_id && user.id === output.user_id) {
      filteredOutputValues = {
        id: output.id,
        expires_at: output.expires_at,
        created_at: output.created_at,
        updated_at: output.updated_at,
      };
    }
  }

  if (capacities === "read:user") {
    filteredOutputValues = {
      id: output.id,
      capacities: output.capacities,
      username: output.username,
      created_at: output.created_at,
      updated_at: output.updated_at,
    };
  }

  if (capacities === "read:activation_token") {
    filteredOutputValues = {
      id: output.id,
      used: output.used,
      expires_at: output.expires_at,
      created_at: output.created_at,
      updated_at: output.updated_at,
    };
  }

  if (capacities === "read:recovery_token") {
    filteredOutputValues = validator(
      {
        used: output.used,
        expires_at: output.expires_at,
        created_at: output.created_at,
        updated_at: output.updated_at,
      },
      {
        used: "required",
        expires_at: "required",
        created_at: "required",
        updated_at: "required",
      },
    );
  }

  // Force the clean up of "undefined" values
  return JSON.parse(JSON.stringify(filteredOutputValues));
}

function validateUser(user) {
  if (!user) {
    throw new ValidationError({
      message: `Nenhum "user" foi especificado para a ação de autorização.`,
      action: `Contate o suporte informado o campo "errorId".`,
    });
  }

  if (!user.capacities || !Array.isArray(user.capacities)) {
    throw new ValidationError({
      message: `"user" não possui "capacities" ou não é um array.`,
      action: `Contate o suporte informado o campo "errorId".`,
    });
  }
}

function validatecapacities(capacities) {
  if (!capacities) {
    throw new ValidationError({
      message: `Nenhuma "capacities" foi especificada para a ação de autorização.`,
      action: `Contate o suporte informado o campo "errorId".`,
    });
  }

  if (!availablecapacities.includes(capacities)) {
    throw new ValidationError({
      message: `A capacities utilizada não está disponível na lista de capacities existentes.`,
      action: `Contate o suporte informado o campo "errorId".`,
      context: {
        capacities: capacities,
      },
    });
  }
}

function validateInput(input) {
  if (!input) {
    throw new ValidationError({
      message: `Nenhum "input" foi especificado para a ação de filtro.`,
      action: `Contate o suporte informado o campo "errorId".`,
    });
  }
}

function validateOutput(output) {
  if (!output) {
    throw new ValidationError({
      message: `Nenhum "output" foi especificado para a ação de filtro.`,
      action: `Contate o suporte informado o campo "errorId".`,
    });
  }
}

function canRequest(capacities, request) {
  const userTryingToRequest = request.context.user;

  let IscapacitiesNotAvailable = false;
  if (!Array.isArray(capacities))
    IscapacitiesNotAvailable =
      !userTryingToRequest.capacities.includes(capacities);
  else
    IscapacitiesNotAvailable = !userTryingToRequest.capacities.some((r) =>
      capacities.includes(r),
    );

  if (IscapacitiesNotAvailable) {
    throw new ForbiddenError({
      message: `Usuário não pode executar esta operação.`,
      action: `Verifique se este usuário possui a capacities "${Array.isArray(capacities) ? capacities.join('" ou "') : capacities}".`,
    });
  }
}

export default Object.freeze({
  can,
  canRequest,
  filterOutput,
  filterInput,
});
