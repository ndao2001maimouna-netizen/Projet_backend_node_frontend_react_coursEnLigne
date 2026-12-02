'use strict'

const { createHash, randomUUID } = require('node:crypto')

const email = 'teacher@cours-alygne.test'
const tokenHash = createHash('sha256').update('cours-alygne-demo-revoked-refresh-token').digest('hex')

module.exports = {
  async up(queryInterface) {
    const [users] = await queryInterface.sequelize.query(
      'SELECT id FROM users WHERE email = :email LIMIT 1;',
      { replacements: { email } },
    )
    if (!users || users.length === 0) {
      throw new Error(`Le compte de démonstration ${email} est introuvable.`)
    }

    await queryInterface.bulkDelete('refresh_tokens', { token_hash: tokenHash })

    const now = new Date()
    await queryInterface.bulkInsert('refresh_tokens', [
      {
        id: randomUUID(),
        user_id: users[0].id,
        session_id: randomUUID(),
        token_hash: tokenHash,
        jwt_id: randomUUID(),
        expires_at: new Date(now.getTime() - 60_000),
        revoked_at: now,
        revoke_reason: 'seeded_demo',
        replaced_by_id: null,
        reuse_detected_at: null,
        user_agent: 'Demo seeder',
        ip_address: '192.0.2.10',
        last_used_at: null,
        created_at: now,
        updated_at: now,
      },
    ])
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('refresh_tokens', { token_hash: tokenHash })
  },
}
