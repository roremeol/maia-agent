import { ageFromMessage } from "../../infra/maia/maia-locale.js";
import {
  createSessionContext,
  publicSessionContext,
  updateSessionContext,
} from "../../infra/maia/session-context.js";

test("session keeps explicit age and allowlisted interests beyond the transcript window", () => {
  const first = updateSessionContext(
    createSessionContext(),
    "Meu filho tem 3 anos e gosta de animais",
  );
  const later = updateSessionContext(first, "Ele prefere cantigas");
  expect(later).toMatchObject({
    ageYears: 3,
    interests: ["animals", "songs"],
  });
  expect(updateSessionContext(later, "Na verdade tem 4 anos").ageYears).toBe(4);
  expect(
    updateSessionContext(later, "Não tem 3 anos, tem 4 anos").ageYears,
  ).toBe(4);
  expect(
    updateSessionContext(later, "Na verdade não gosta de animais").interests,
  ).toEqual(["songs"]);
  expect(
    publicSessionContext({ ...later, interests: ["animals", "segredo"] })
      .interests,
  ).toEqual(["animals"]);
  expect(ageFromMessage("my child is 3 years old")).toBe(3);
  expect(
    updateSessionContext(
      createSessionContext(),
      "My child is 3 years old and loves animals",
    ),
  ).toMatchObject({ ageYears: 3, interests: ["animals"] });
  expect(
    updateSessionContext(createSessionContext(), "Ela ama bichos").interests,
  ).toEqual(["animals"]);
  expect(
    updateSessionContext(later, "He does not like animals").interests,
  ).toEqual(["songs"]);
});

test("a product becomes selected only when its title appears in an authorized catalog result", () => {
  const current = createSessionContext();
  const results = [
    {
      name: "catalog.search",
      result: [{ id: "9781", title: "Um Gorila", isbn: "9781" }],
    },
  ];
  expect(
    updateSessionContext(current, "Um Gorila", results).selectedProduct,
  ).toEqual({ id: "9781", title: "Um Gorila", isbn: "9781" });
  expect(
    updateSessionContext(current, "Um Gorila", []).selectedProduct,
  ).toBeNull();
  expect(
    updateSessionContext(current, "Um Gorila", [
      { name: "order.read", result: { id: "9781", title: "Um Gorila" } },
    ]).selectedProduct,
  ).toBeNull();
});
