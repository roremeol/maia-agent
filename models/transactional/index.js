import { render } from "@react-email/render";

import {
  ActivationEmailHtml,
  ActivationEmailText,
} from "./emails/activation.jsx";

import { RecoveryEmailHtml, RecoveryEmailText } from "./emails/recovery.jsx";

import { WelcomeEmailHtml, WelcomeEmailText } from "./emails/welcome.jsx";

export const ActivationEmail = async (props) => ({
  html: await render(ActivationEmailHtml(props)),
  text: ActivationEmailText(props),
});

export const RecoveryEmail = async (props) => ({
  html: await render(RecoveryEmailHtml(props)),
  text: RecoveryEmailText(props),
});

export const WelcomeEmail = async (props) => ({
  html: await render(WelcomeEmailHtml(props)),
  text: WelcomeEmailText(props),
});
