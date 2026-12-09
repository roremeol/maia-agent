import Joi from "joi";

import { ValidationError } from "infra/errors.js";

const MAX_INTEGER = 2147483647;
const MIN_INTEGER = -2147483648;
const MIN_PASSWORD_LENGTH = 6;
const MAX_PASSWORD_BYTES = 72;

const cachedSchemas = {};

const defaultSchema = Joi.object()
  .label("body")
  .required()
  .min(1)
  .messages({
    "any.invalid": '{#label} possui o valor inválido "{#value}".',
    "any.only": "{#label} deve possuir um dos seguintes valores: {#valids}.",
    "any.required": "{#label} é um campo obrigatório.",
    "array.base": "{#label} deve ser do tipo Array.",
    "array.min": `{#label} deve possuir ao menos {#limit} {if(#limit==1, "elemento", "elementos")}.`,
    "boolean.base": "{#label} deve ser do tipo Boolean.",
    "date.base": "{#label} deve conter uma data válida.",
    "markdown.empty": "Markdown deve conter algum texto.",
    "number.base": "{#label} deve ser do tipo Number.",
    "number.integer": "{#label} deve ser um Inteiro.",
    "number.max": "{#label} deve possuir um valor máximo de {#limit}.",
    "number.min": "{#label} deve possuir um valor mínimo de {#limit}.",
    "number.unsafe": `{#label} deve possuir um valor entre ${MIN_INTEGER} e ${MAX_INTEGER}.`,
    "password.bytes": `{#label} deve conter no máximo ${MAX_PASSWORD_BYTES} bytes.`,
    "object.base": "{#label} enviado deve ser do tipo Object.",
    "object.min": "Objeto enviado deve ter no mínimo uma chave.",
    "string.alphanum": "{#label} deve conter apenas caracteres alfanuméricos.",
    "string.base": "{#label} deve ser do tipo String.",
    "string.email": "{#label} deve conter um email válido.",
    "string.empty": "{#label} não pode estar em branco.",
    "string.length":
      '{#label} deve possuir {#limit} {if(#limit==1, "caractere", "caracteres")}.',
    "string.ip": "{#label} deve possuir um IP válido.",
    "string.guid": "{#label} deve possuir um token UUID na versão 4.",
    "string.max":
      '{#label} deve conter no máximo {#limit} {if(#limit==1, "caractere", "caracteres")}.',
    "string.min":
      '{#label} deve conter no mínimo {#limit} {if(#limit==1, "caractere", "caracteres")}.',
    "username.reserved": "Este nome de usuário não está disponível para uso.",
    "string.pattern.base": "{#label} está no formato errado.",
    "string.uri": "{#label} deve possuir um link válido.",
  });

export default function validator(object, keys) {
  const containsSensitiveInput = [
    "password",
    "current_password",
    "password_confirmation",
    "session_id",
  ].some((key) => key in keys);
  // Force the clean up of "undefined" values since JSON
  // doesn't support them and Joi doesn't clean
  // them up. Also handles the case where the
  // "object" is not a valid JSON.
  try {
    object = JSON.parse(JSON.stringify(object));
  } catch (error) {
    throw new ValidationError({
      message:
        "Não foi possível interpretar o valor enviado, verifique se o valor enviado é um JSON válido.",
      ...(!containsSensitiveInput && { cause: error }),
    });
  }

  const keysString = Object.keys(keys).join(",");

  if (!cachedSchemas[keysString]) {
    let finalSchema = defaultSchema;

    for (const key of Object.keys(keys)) {
      const keyValidationFunction = schemas[key];
      finalSchema = finalSchema.concat(keyValidationFunction());
    }
    cachedSchemas[keysString] = finalSchema;
  }

  const { error, value } = cachedSchemas[keysString].validate(object, {
    stripUnknown: true,
    context: {
      required: keys,
    },
    errors: {
      escapeHtml: true,
      wrap: {
        array: false,
        string: '"',
      },
    },
  });

  if (error) {
    throw new ValidationError({
      message: error.details[0].message,
      // Password validation causes retain plaintext input in Joi's original object.
      ...(!containsSensitiveInput && { cause: error }),
    });
  }

  return value;
}

const schemas = {
  session_id: function () {
    return Joi.object({
      session_id: Joi.string().length(96).hex().when("$required.session_id", {
        is: "required",
        then: Joi.required(),
        otherwise: Joi.optional(),
      }),
    });
  },
  username: function () {
    return Joi.object({
      username: Joi.string()
        .alphanum()
        .min(3)
        .max(30)
        .trim()
        .custom(checkReservedUsernames, "check if username is reserved")
        .when("$required.username", {
          is: "required",
          then: Joi.required(),
          otherwise: Joi.optional(),
        }),
    });
  },

  email: function () {
    return Joi.object({
      email: Joi.string()
        .email()
        .min(7)
        .max(254)
        .lowercase()
        .trim()
        .when("$required.email", {
          is: "required",
          then: Joi.required(),
          otherwise: Joi.optional(),
        }),
    });
  },

  password: function () {
    return Joi.object({
      // bcrypt uses at most 72 bytes; character count can hide multibyte truncation.
      password: Joi.string()
        .min(MIN_PASSWORD_LENGTH)
        .trim()
        .custom(validatePasswordByteLength)
        .when("$required.password", {
          is: "required",
          then: Joi.required(),
          otherwise: Joi.optional(),
        }),
    });
  },

  current_password: function () {
    return Joi.object({
      current_password: Joi.string()
        .min(MIN_PASSWORD_LENGTH)
        .trim()
        .custom(validatePasswordByteLength)
        .when("$required.current_password", {
          is: "required",
          then: Joi.required(),
          otherwise: Joi.optional(),
        }),
    });
  },

  password_confirmation: function () {
    return Joi.object({
      password: Joi.string().invalid(Joi.ref("current_password")).messages({
        "any.invalid": "A nova senha deve ser diferente da senha atual.",
      }),
      password_confirmation: Joi.string()
        .trim()
        .valid(Joi.ref("password"))
        .when("$required.password_confirmation", {
          is: "required",
          then: Joi.required(),
          otherwise: Joi.optional(),
        })
        .messages({ "any.only": "A confirmação deve ser igual à nova senha." }),
    });
  },

  authorization: function () {
    return Joi.object({
      authorization: Joi.string()
        .trim()
        .pattern(
          /^(Bearer\s[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})|(Basic\s(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=|[A-Za-z0-9+/]{4}))$/,
        )
        .when("$required.authorization", {
          is: "required",
          then: Joi.required(),
          otherwise: Joi.optional(),
        }),
    });
  },
};

/** Reject bcrypt inputs that would be silently truncated after trimming.
 * @example validatePasswordByteLength("senha123", helpers);
 */
function validatePasswordByteLength(value, helpers) {
  if (Buffer.byteLength(value, "utf8") > MAX_PASSWORD_BYTES) {
    return helpers.error("password.bytes");
  }
  return value;
}

function checkReservedUsernames(username, helpers) {
  if (
    //webserver.isServerlessRuntime &&
    reservedDevUsernames.includes(username.toLowerCase()) ||
    reservedUsernames.includes(username.toLowerCase()) ||
    reservedUsernamesStartingWith.find((reserved) =>
      username.toLowerCase().startsWith(reserved),
    )
  ) {
    return helpers.error("username.reserved");
  }
  return username;
}

const reservedDevUsernames = ["admin", "user"];
const reservedUsernamesStartingWith = ["favicon", "manifest"];
const reservedUsernames = [
  "account",
  "administracao",
  "administrador",
  "administradora",
  "administradores",
  "administrator",
  "afiliado",
  "afiliados",
  "ajuda",
  "alerta",
  "alertas",
  "all",
  "analytics",
  "anonymous",
  "anunciar",
  "anuncie",
  "anuncio",
  "anuncios",
  "api",
  "app",
  "apps",
  "autenticacao",
  "auth",
  "authentication",
  "autorizacao",
  "avatar",
  "backup",
  "banner",
  "banners",
  "beta",
  "blog",
  "cadastrar",
  "cadastro",
  "carrinho",
  "categoria",
  "categorias",
  "categories",
  "category",
  "ceo",
  "cfo",
  "checkout",
  "classificados",
  "comentario",
  "comentarios",
  "compartilhada",
  "compartilhadas",
  "compartilhado",
  "compartilhados",
  "comunidade",
  "comunidades",
  "config",
  "configuracao",
  "configuracoes",
  "configurar",
  "configure",
  "conta",
  "contas",
  "contato",
  "contatos",
  "content",
  "conteudos",
  "contrato",
  "convite",
  "convites",
  "create",
  "criar",
  "css",
  "cto",
  "cultura",
  "curso",
  "cursos",
  "dados",
  "dashboard",
  "desconectar",
  "descricao",
  "description",
  "deslogar",
  "diretrizes",
  "discussao",
  "docs",
  "documentacao",
  "download",
  "downloads",
  "draft",
  "edit",
  "editar",
  "editor",
  "email",
  "estatisticas",
  "eu",
  "faq",
  "features",
  "gerente",
  "grupo",
  "grupos",
  "guest",
  "guidelines",
  "hoje",
  "imagem",
  "imagens",
  "init",
  "interface",
  "licenca",
  "log",
  "login",
  "logout",
  "loja",
  "me",
  "membership",
  "moderacao",
  "moderador",
  "moderadora",
  "moderadoras",
  "moderadores",
  "museu",
  "news",
  "newsletter",
  "newsletters",
  "notificacoes",
  "notification",
  "notifications",
  "ontem",
  "pagina",
  "password",
  "patrocinada",
  "patrocinadas",
  "patrocinado",
  "patrocinados",
  "perfil",
  "pesquisa",
  "popular",
  "post",
  "postar",
  "posts",
  "preferencias",
  "promoted",
  "promovida",
  "promovidas",
  "promovido",
  "promovidos",
  "public",
  "publicar",
  "publish",
  "rascunho",
  "recentes",
  "register",
  "registration",
  "regras",
  "relatorio",
  "relatorios",
  "replies",
  "reply",
  "resetar-senha",
  "resetar",
  "resposta",
  "respostas",
  "root",
  "rootuser",
  "rss",
  "sair",
  "senha",
  "sobre",
  "sponsored",
  "status",
  "sudo",
  "superuser",
  "suporte",
  "support",
  "swr",
  "sysadmin",
  "tabnew",
  "tabnews",
  "tag",
  "tags",
  "termos-de-uso",
  "termos",
  "terms",
  "toc",
  "todos",
  "trending",
  "upgrade",
  "username",
  "users",
  "usuario",
  "usuarios",
  "va",
  "vagas",
  "videos",
];
