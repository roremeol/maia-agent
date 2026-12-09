import { DefaultLayout, DefaultLayoutText, Section, Text } from "../components";

export const WelcomeEmailText = ({ username }) => {
  const content = `${process.env.APP_NAME || "Dummy APP"} - Seja bem-vindo, uma rede viva de leitura compartilhada, feita para
      levar livros infantis até famílias que desejam encantar suas crianças com
      boas histórias.`;

  return DefaultLayoutText({ username, content });
};

export const WelcomeEmailHtml = ({ username }) => (
  <DefaultLayout
    username={username}
    previewText={`${process.env.APP_NAME || "Dummy APP"} - Bem-vindo!`}
  >
    <Text style={text}>
      Bem-vindo ao {process.env.APP_NAME || "Dummy APP"}, uma rede viva de
      leitura compartilhada, criada para levar livros infantis até famílias que
      desejam encantar suas crianças com boas histórias.
    </Text>

    <Text style={text}>
      Aqui, cada livro viaja de mão em mão, tecendo uma corrente de afeto,
      imaginação e descoberta. A cada nova leitura, ele se renova e agora você
      faz parte dessa jornada!
    </Text>

    <Section style={list}>
      <Text style={list_title}>Como funciona:</Text>
      <Text style={list_item}>
        - Receba o livro em mãos e escaneie o QR Code na 4ª capa com seu
        celular.
      </Text>
      <Text style={list_item}>
        - Leia com calma e carinho, mas lembre-se: essa história ainda tem
        muitos caminhos a seguir e outros leitores à espera
      </Text>
      <Text style={list_item}>
        - Compartilhe sua avaliação no sistema, ajudando a rede a crescer.
      </Text>
      <Text style={list_item}>
        - Libere o livro com um clique e entregue ao próximo leitor.
      </Text>
      <Text style={list_item}>
        - E pronto! A rede segue viva e você pode receber novos livros em breve!
      </Text>
    </Section>

    <Section style={list}>
      <Text style={list_title}>
        Ao entrar para a {process.env.APP_NAME || "Dummy APP"}, você assume uma
        missão especial:
      </Text>
      <Text style={list_item}>
        - Aceitar e repassar somente livros em bom estado, garantindo uma boa
        experiência para todos.
      </Text>
      <Text style={list_item}>
        - Cuidar do livro com atenção e respeito, como quem cuida de uma
        história viva.
      </Text>
      <Text style={list_item}>
        - Entregar o livro inteiro ao próximo leitor.
      </Text>
      <Text style={list_item}>
        - Garantir o repasse após a leitura, mantendo a corrente em movimento.
      </Text>
      <Text style={list_item}>
        - Encontrar alguém disposto a participar, assim como você, e espalhar
        encantamento por meio da leitura.
      </Text>
    </Section>

    <Text style={text}>
      O {process.env.APP_NAME || "Dummy APP"} é feito por pessoas como você: que
      acreditam na leitura como elo entre gerações e como uma semente poderosa
      de transformação.
    </Text>

    <Text style={text}>
      Quando você compartilha um livro, todos crescem: As crianças, pelo que
      aprendem. A rede, pela colaboração de cada um. E você, pelas descobertas
      que virão.
    </Text>

    <Text style={text}>Sua jornada começa agora. Vamos juntos?</Text>
  </DefaultLayout>
);

WelcomeEmailHtml.PreviewProps = {
  username: "User",
};

export default WelcomeEmailHtml;

const text = {
  margin: "24px 0",
};

const list = {
  alignItems: "flex-start",
  display: "inline-flex",
  marginLeft: "12px",
  marginRight: "32px",
  marginBottom: "36px",
};

const list_title = {
  fontSize: "18px",
  lineHeight: "28px",
  marginBottom: "8px",
  marginTop: "0px",
};

const list_item = {
  fontSize: "14px",
  lineHeight: "24px",
  margin: "0px",
  marginLeft: "18px",
};
