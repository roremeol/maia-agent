import {
  currentStoreOffer,
  describeStoreOffer,
} from "../../infra/maia/offer.js";
import { MemoryMaiaStore } from "../../infra/maia/store.js";
import { createChatResponder } from "../../infra/maia/terminal-chat.js";
import { createTerminalDemoFixture } from "../../infra/maia/terminal-demo.js";

const now = new Date("2026-12-10T12:00:00Z");
const baseOffer = {
  priceMinor: 2590,
  currency: "BRL",
  quantity: 2,
  verifiedAt: "2026-12-10T11:00:00Z",
  expiresAt: "2026-12-11T11:00:00Z",
};

test("only current and correctly shaped merchant offers become buyer facts", () => {
  const store = { currency: "BRL", locale: "pt-BR", inventoryMode: "tracked" };
  expect(currentStoreOffer(baseOffer, store, now)).toMatchObject({
    priceMinor: 2590,
    quantity: 2,
  });
  expect(
    currentStoreOffer({ ...baseOffer, expiresAt: now }, store, now),
  ).toBeNull();
  expect(
    currentStoreOffer({ ...baseOffer, currency: "USD" }, store, now),
  ).toBeNull();
  expect(
    currentStoreOffer({ ...baseOffer, priceMinor: null }, store, now),
  ).toMatchObject({ priceMinor: null, quantity: 2 });
  expect(
    currentStoreOffer(
      { ...baseOffer, priceMinor: null, quantity: null },
      store,
      now,
    ),
  ).toBeNull();
  expect(
    currentStoreOffer({ ...baseOffer, quantity: -1 }, store, now),
  ).toBeNull();
  expect(
    currentStoreOffer({ ...baseOffer, verifiedAt: "2027-01-01" }, store, now),
  ).toBeNull();
});

test("tracked and untracked stores present price with different stock claims", () => {
  const tracked = describeStoreOffer(baseOffer, {
    locale: "pt-BR",
    inventoryMode: "tracked",
  });
  expect(tracked).toMatchObject({ price: "R$ 25,90", quantity: 2 });
  const untracked = describeStoreOffer(baseOffer, {
    locale: "en-US",
    inventoryMode: "untracked",
  });
  expect(untracked.quantity).toBeNull();
  expect(untracked.price).toContain("R$25.90");
});

test("buyer sees a current tenant offer but not another store's offer", async () => {
  const fixture = createTerminalDemoFixture();
  fixture.stores[0].inventoryMode = "tracked";
  fixture.offers = [
    {
      ...baseOffer,
      tenantId: "grio-demo",
      productId: "9786560651289",
      expiresAt: "2099-01-01T00:00:00Z",
    },
  ];
  const repository = new MemoryMaiaStore(fixture);
  const respond = createChatResponder(
    { buyerId: "comprador-1", offline: true },
    repository,
    {},
  );
  await respond("Conte mais sobre O Maiô da Dona Aranha");
  const price = await respond("Qual o preço e a quantidade em estoque?");
  expect(price.reply).toContain("25,90");
  expect(price.reply).toContain("quantidade informada é 2");
  expect(repository.findOffer("other-store", "9786560651289")).toBeNull();
});

test("missing stock quantity never becomes a positive availability claim", async () => {
  const fixture = createTerminalDemoFixture();
  fixture.stores[0].inventoryMode = "tracked";
  fixture.offers = [
    {
      ...baseOffer,
      tenantId: "grio-demo",
      productId: "9786560651289",
      quantity: null,
      expiresAt: "2099-01-01T00:00:00Z",
    },
  ];
  const respond = createChatResponder(
    { buyerId: "comprador-1", offline: true },
    new MemoryMaiaStore(fixture),
    {},
  );
  await respond("Conte mais sobre O Maiô da Dona Aranha");
  const stock = await respond("Tem em estoque?");
  expect(stock.reply).toContain("quantidade ainda não foi confirmada");
  expect(stock.reply).not.toContain("quantidade informada é 0");
});

test("tracked stock can be reported when merchant price is still unknown", async () => {
  const fixture = createTerminalDemoFixture();
  fixture.stores[0].inventoryMode = "tracked";
  fixture.offers = [
    {
      ...baseOffer,
      tenantId: "grio-demo",
      productId: "9786560651289",
      priceMinor: null,
      quantity: 0,
      expiresAt: "2099-01-01T00:00:00Z",
    },
  ];
  const respond = createChatResponder(
    { buyerId: "comprador-1", offline: true },
    new MemoryMaiaStore(fixture),
    {},
  );
  await respond("Conte mais sobre O Maiô da Dona Aranha");
  const result = await respond("Qual o preço e a quantidade?");
  expect(result.reply).toContain("não tenho preço verificado");
  expect(result.reply).toContain("estoque informado é zero");
  expect(result.reply).not.toContain("null");
});
