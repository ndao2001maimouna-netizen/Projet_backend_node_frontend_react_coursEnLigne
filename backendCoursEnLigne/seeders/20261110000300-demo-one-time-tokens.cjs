'use strict'

const { createHash, randomUUID } = require('node:crypto')

const email = 'learner@cours-alygne.test'
const purposes = ['verify_email', 'reset_password']
const tokenHashFor = (purpose) =>
  createHash('sha256').update(`cours-alygne-demo-consumed-${purpose}`).digest('hex')

module.exports = {
  async up(queryInterface) {
    const [users] = await queryInterface.sequelize.query(
      'SELECT id FROM users WHERE email = :email LIMIT 1;',
      { replacements: { email } },
    )
    if (!users || users.length === 0) {
      throw new Error(`Le compte de démonstration ${email} est introuvable.`)
    }

    const now = new Date()
    for (const purpose of purposes) {
      const tokenHash = tokenHashFor(purpose)
      await queryInterface.bulkDelete('one_time_tokens', { token_hash: tokenHash })
      await queryInterface.bulkInsert('one_time_tokens', [
        {
          id: randomUUID(),
          user_id: users[0].id,
          purpose,
          token_hash: tokenHash,
          context_hash: createHash('sha256').update(`demo-context-${purpose}`).digest('hex'),
          expires_at: new Date(now.getTime() - 60_000),
          consumed_at: now,
          requested_ip: '192.0.2.10',
          created_at: now,
          updated_at: now,
        },
      ])
    }
  },

  async down(queryInterface) {
    for (const purpose of purposes) {
      await queryInterface.bulkDelete('one_time_tokens', {
        token_hash: tokenHashFor(purpose),
      })
    }
  },
}
