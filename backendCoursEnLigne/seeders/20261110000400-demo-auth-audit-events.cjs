'use strict'

const { createHash } = require('node:crypto')

const events = [
  {
    id: 'a0000000-0000-4000-8000-000000000001',
    email: 'admin@cours-alygne.test',
    event_type: 'auth.login.succeeded',
    status: 'success',
    metadata: { source: 'demo_seed' },
  },
  {
    id: 'a0000000-0000-4000-8000-000000000002',
    email: 'teacher@cours-alygne.test',
    event_type: 'auth.email.verified',
    status: 'success',
    metadata: { source: 'demo_seed' },
  },
  {
    id: 'a0000000-0000-4000-8000-000000000003',
    email: 'learner@cours-alygne.test',
    event_type: 'auth.login.failed',
    status: 'failure',
    metadata: { reason: 'demo_only' },
  },
]

const emailHash = (email) => createHash('sha256').update(email.trim().toLowerCase()).digest('hex')

module.exports = {
  async up(queryInterface) {
    const emails = events.map((event) => event.email)
    const [users] = await queryInterface.sequelize.query(
      'SELECT id, email FROM users WHERE email IN (:emails);',
      { replacements: { emails } },
    )
    const userIds = new Map(users.map((user) => [user.email, user.id]))
    const missingEmail = emails.find((email) => !userIds.has(email))
    if (missingEmail) {
      throw new Error(`Le compte de démonstration ${missingEmail} est introuvable.`)
    }

    const now = new Date()
    const ids = events.map((event) => event.id)
    await queryInterface.bulkDelete('auth_audit_events', { id: ids })
    await queryInterface.bulkInsert(
      'auth_audit_events',
      events.map((event) => ({
        id: event.id,
        user_id: userIds.get(event.email),
        event_type: event.event_type,
        status: event.status,
        email_hash: emailHash(event.email),
        ip_address: '192.0.2.10',
        user_agent: 'Demo seeder',
        metadata: event.metadata,
        created_at: now,
        updated_at: now,
      })),
    )
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('auth_audit_events', {
      id: events.map((event) => event.id),
    })
  },
}
