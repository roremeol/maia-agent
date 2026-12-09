import {
  Body,
  Container,
  Head,
  Heading,
  Html,
  Img,
  Preview,
  Text,
  Section,
  Row,
  Column,
  Link,
} from "@react-email/components";

import {
  FaLink,
  FaInstagram,
  FaYoutubeSquare,
  FaShoppingCart,
} from "react-icons/fa";

export const DefaultLayoutText = ({ username = null, content }) => {
  return `Olá${username && `, ${username}`}!

${content}

Atenciosamente,
Equipe ${process.env.APP_NAME || "Dummy APP"}`;
};

export const DefaultLayout = ({ username, previewText, children }) => (
  <Html>
    <Head />
    <Preview>{previewText}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>Olá{username && `, ${username}`}!</Heading>

        {children}

        <Text style={footer}>
          Atenciosamente, <br />
          Equipe {process.env.APP_NAME || "Dummy APP"} <br />
        </Text>
        {/*
        <Img
          src="https://grio.club/favicon.png"
          width="32"
          height="32"
          alt="Griô"
        />
       <Section style={socialMediaSection}>
          <Row>
            <Column>
              <Link
                href="https://www.instagram.com/grio.club/"
                style={socialMediaLink}
              >
                <FaInstagram />
              </Link>
            </Column>
            <Column>
              <Link
                href="https://www.youtube.com/@grio-club"
                style={socialMediaLink}
              >
                <FaYoutubeSquare />
              </Link>
            </Column>
            <Column>
              <Link href="https://grio.club" style={socialMediaLink}>
                <FaLink />
              </Link>
            </Column>
            <Column>
              <Link href="https://grio.club/store" style={socialMediaLink}>
                <FaShoppingCart />
              </Link>
            </Column>
          </Row>
        </Section> */}
      </Container>
    </Body>
  </Html>
);

const main = {
  backgroundColor: "#ffffff",
  fontFamily:
    "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif",
};

const container = {
  paddingLeft: "12px",
  paddingRight: "12px",
  margin: "0 auto",
};

const h1 = {
  color: "#333",
  fontSize: "24px",
  fontWeight: "bold",
  margin: "40px 0",
  padding: "0",
};

const footer = {
  color: "#898989",
  fontSize: "12px",
  lineHeight: "22px",
  marginTop: "24px",
  marginBottom: "4px",
};

const socialMediaSection = {
  textAlign: "center",
  marginTop: "24px",
  marginBottom: "50px",
  minWidth: "200px",
  width: "50vw",
};

const socialMediaLink = {
  fontSize: "1.5em",
  padding: "0.5em 0.4em",
  color: "#898989",
  alignItems: "center",
  borderWidth: "1px",
  borderColor: "transparent",
};
