/** @typedef {{reply:string,toolCalls:{name:string,arguments:object}[]}} MaiaProposal */

/** Parse the contract all model strategies must return.
 * @example parseMaiaProposalText('{"reply":"Oi","toolCalls":[]}')
 * @param {string} raw @returns {MaiaProposal}
 */
export function parseMaiaProposalText(raw) {
  if (typeof raw !== "string")
    throw new Error("Invalid model output; expected JSON text.");
  const proposal = JSON.parse(raw);
  if (typeof proposal.reply !== "string" || !Array.isArray(proposal.toolCalls))
    throw new Error(
      "Invalid model output; expected reply string and toolCalls array.",
    );
  return proposal;
}
