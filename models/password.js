import bcryptjs from "bcryptjs";

async function hash(password) {
  return await bcryptjs.hash(password, 14);
}

async function compare(providedPassword, storedPassword) {
  return await bcryptjs.compare(providedPassword, storedPassword);
}

export default Object.freeze({
  hash,
  compare,
});
