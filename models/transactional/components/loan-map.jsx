import { Img, Section } from "@react-email/components";
import { Link } from "./link";
import { Text } from "./text";

/**
 * Shows an optional city map with an accessible link and provider attribution.
 * @param {{ map?: import('../../loan-email-map').LoanEmailMap|null }} props
 * @returns {import('react').ReactElement|null}
 * @example <LoanMap map={receiptMap} />
 */
export function LoanMap({ map }) {
  if (!map) return null;
  return (
    <Section
      style={{
        width: "100%",
        maxWidth: "512px",
        height: "auto",
        margin: "0 auto 30px auto",
      }}
    >
      <Text>Localização aproximada da retirada: {map.label}</Text>
      <Link href="https://www.openstreetmap.org/copyright">
        <Img
          src={map.imageUrl}
          alt={`Mapa da região de ${map.label} (localização aproximada)`}
          width="512"
          height="536"
          style={{
            width: "100%",
            maxWidth: "512px",
            height: "auto",
            margin: "0 auto",
          }}
        />
        © OpenStreetMap contributors
      </Link>
    </Section>
  );
}
