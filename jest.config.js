const dotenv = require("dotenv");
const dotenvExpand = require("dotenv-expand");
const myEnv = dotenv.config({
  path: ".env.development",
});
dotenvExpand.expand(myEnv);

const nextJest = require("next/jest");

const createJestConfig = nextJest({
  dir: ".",
});
const jestConfig = createJestConfig({
  moduleDirectories: ["node_modules", "<rootDir>"],
  watchPathIgnorePatterns: ["/node_modules/"],
  testTimeout: 60000,
  testEnvironment: "node",
});

module.exports = async () => {
  const config = await jestConfig();
  return {
    ...config,
    transformIgnorePatterns: [
      "/node_modules/(?!(?:node-pg-migrate|@faker-js/faker|uuid|cookie)/)",
      "^.+\\.module\\.(css|sass|scss)$",
    ],
  };
};
