import { Link } from "./link";
import { Text } from "./text";
import { Column, Img } from "@react-email/components";

export const Book = ({ title, image, link = "#" }) => {
  return (
    <Column width="50%" align="center" margin="8px">
      <Link href={link} style={linkStyle}>
        <Img
          alt={title}
          style={imgStyle}
          width="auto"
          height="168"
          src={image}
        />
        <Text>{title}</Text>
      </Link>
    </Column>
  );
};

const imgStyle = {
  borderRadius: "8px",
  objectFit: "scale-down",
  boxShadow: "0 19px 38px rgba(0,0,0,0.30), 0 15px 12px rgba(0,0,0,0.22)",
};

const linkStyle = {
  margin: "8px",
};
