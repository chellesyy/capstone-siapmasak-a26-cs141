const db = require('../db');

let apiIdColumnPromise;

async function hasApiIdColumn() {
  if (!apiIdColumnPromise) {
    apiIdColumnPromise = db.query(
      "SELECT EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid = to_regclass('cabang') AND attname = 'api_id' AND NOT attisdropped) AS exists"
    ).then(({ rows }) => rows[0].exists).catch((error) => {
      apiIdColumnPromise = null;
      throw error;
    });
  }
  return Boolean(await apiIdColumnPromise);
}

async function resolveBranchId(contractId) {
  if (contractId == null || String(contractId).trim() === '') return null;
  if (await hasApiIdColumn()) {
    const id = Number(contractId);
    const query = Number.isInteger(id) && id > 0
      ? db.query('SELECT id::text AS id FROM cabang WHERE api_id = $1', [id])
      : db.query('SELECT id::text AS id FROM cabang WHERE id::text = $1', [String(contractId)]);
    const { rows: [branch] } = await query;
    return branch?.id ?? null;
  }

  const { rows: [branch] } = await db.query('SELECT id::text AS id FROM cabang WHERE id::text = $1', [String(contractId)]);
  return branch?.id ?? null;
}

async function toContractBranchId(databaseId) {
  if (databaseId == null) return null;
  if (await hasApiIdColumn()) {
    const { rows: [branch] } = await db.query('SELECT api_id FROM cabang WHERE id::text = $1', [String(databaseId)]);
    return branch ? Number(branch.api_id) : null;
  }

  const id = Number(databaseId);
  return Number.isInteger(id) ? id : null;
}

module.exports = { resolveBranchId, toContractBranchId };
