// Credit ledger: records how many characters each account has been billed.
// Every charge has a key. If the same key shows up twice (for example
// because a failed job is retried), the second charge is ignored.
window.Clipline = window.Clipline || {};

window.Clipline.createLedger = function createLedger(accounts) {
  const usedByAccount = {};
  accounts.forEach((account) => { usedByAccount[account.id] = 0; });

  const seenKeys = new Set();
  const stats = { charges: 0, duplicatesBlocked: 0, refunded: 0 };

  // Returns true if credits were taken, false if this key was already charged.
  function charge(key, accountId, amount) {
    if (seenKeys.has(key)) {
      stats.duplicatesBlocked += 1;
      return false;
    }
    seenKeys.add(key);
    usedByAccount[accountId] += amount;
    stats.charges += 1;
    return true;
  }

  // Gives credits back, used when a job fails for good.
  function refund(accountId, amount) {
    usedByAccount[accountId] -= amount;
    stats.refunded += amount;
  }

  return { charge, refund, usedByAccount, stats };
};
