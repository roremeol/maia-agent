/** Accept only current merchant facts shaped for this store.
 * @example currentStoreOffer({priceMinor:1299,currency:"BRL",verifiedAt:"2026-01-01",expiresAt:"2027-01-01"}, store, new Date("2026-06-01"))
 */
export function currentStoreOffer(offer, store, now) {
  if (!offer || offer.currency !== store.currency) return null;
  if (!offer.verifiedAt || !offer.expiresAt) return null;
  const verifiedAt = new Date(offer.verifiedAt).getTime();
  const expiresAt = new Date(offer.expiresAt).getTime();
  if (!Number.isFinite(verifiedAt) || verifiedAt > now.getTime()) return null;
  if (!Number.isFinite(expiresAt) || expiresAt <= now.getTime()) return null;
  const priceMinor = offer.priceMinor == null ? null : Number(offer.priceMinor);
  if (
    priceMinor !== null &&
    (!Number.isSafeInteger(priceMinor) || priceMinor < 0)
  )
    return null;
  const quantity = offer.quantity == null ? null : Number(offer.quantity);
  if (quantity !== null && (!Number.isSafeInteger(quantity) || quantity < 0))
    return null;
  if (
    priceMinor === null &&
    (store.inventoryMode !== "tracked" || quantity === null)
  )
    return null;
  return { priceMinor, currency: offer.currency, quantity };
}

/** Format an accepted offer for the configured locale and inventory mode.
 * @example describeStoreOffer({priceMinor:1299,currency:"BRL",quantity:2}, {locale:"pt-BR",inventoryMode:"tracked"})
 */
export function describeStoreOffer(offer, store) {
  const money = new Intl.NumberFormat(store.locale, {
    style: "currency",
    currency: offer.currency,
  });
  const decimals = money.resolvedOptions().maximumFractionDigits;
  const price =
    offer.priceMinor === null
      ? null
      : money.format(offer.priceMinor / 10 ** decimals);
  const quantity = store.inventoryMode === "tracked" ? offer.quantity : null;
  return { price, quantity, inventoryMode: store.inventoryMode };
}
