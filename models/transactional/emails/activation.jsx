import {
  DefaultLayout,
  DefaultLayoutText,
  Link,
  LinkText,
  Text,
} from "../components";

export const ActivationEmailText = ({ username, activationLink }) => {
  const content = `${process.env.APP_NAME || "Dummy APP"} - Clique no link abaixo para ativar seu cadastro:

${activationLink}

Caso você não tenha feito esta requisição, ignore esse email.`;

  return DefaultLayoutText({ username, content });
};

export const ActivationEmailHtml = ({ username, activationLink }) => (
  <DefaultLayout
    username={username}
    previewText={`${process.env.APP_NAME || "Dummy APP"} - Ative seu cadastro`}
  >
    <Link href={activationLink}>Clique aqui para ativar seu cadastro.</Link>

    <LinkText>{activationLink}</LinkText>

    <Text style={text}>
      Caso você não tenha feito esta requisição, ignore esse email.
    </Text>
  </DefaultLayout>
);

ActivationEmailHtml.PreviewProps = {
  username: "User",
  activationLink: "https://grio.club/sign-up/activate/TOKEN_ID",
};

export default ActivationEmailHtml;

const text = {
  margin: "24px 0",
};
