export function activeAgentOptions(users = [], walletSummary = []) {
  const candidates = [
    ...users,
    ...walletSummary.map(row => ({ ...row.agent, _id: row.agent?.id }))
  ];
  const seen = new Set();
  return candidates.filter(account => {
    const id = account?._id || account?.id;
    if (account?.role !== 'AGENT' || account.status !== 'ACTIVE' || !id || seen.has(String(id))) return false;
    seen.add(String(id));
    return true;
  });
}
