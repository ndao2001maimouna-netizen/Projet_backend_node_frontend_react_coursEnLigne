'use strict'

const progressIds = [
  'f0000000-0000-4000-8000-000000000001',
  'f0000000-0000-4000-8000-000000000002',
]
const enrollmentId = 'e0000000-0000-4000-8000-000000000001'
const progress = [
  {
    id: progressIds[0],
    lesson_id: 'c0000000-0000-4000-8000-000000000004',
    status: 'completed',
    progress_percent: 100,
  },
  {
    id: progressIds[1],
    lesson_id: 'c0000000-0000-4000-8000-000000000005',
    status: 'in_progress',
    progress_percent: 35,
  },
]

module.exports = {
  async up(queryInterface) {
    const [lessons] = await queryInterface.sequelize.query(
      'SELECT id FROM lessons WHERE id IN (:lessonIds);',
      { replacements: { lessonIds: progress.map((item) => item.lesson_id) } },
    )
    if (lessons.length !== progress.length) {
      throw new Error('Les leçons de démonstration doivent être créées avant leur progression.')
    }

    const [enrollments] = await queryInterface.sequelize.query(
      'SELECT id FROM enrollments WHERE id = :enrollmentId AND status = :status;',
      { replacements: { enrollmentId, status: 'active' } },
    )
    if (!enrollments.length) {
      throw new Error('L’inscription active de démonstration est introuvable.')
    }

    await queryInterface.bulkDelete('lesson_progress', { id: progressIds })

    const now = new Date()
    await queryInterface.bulkInsert(
      'lesson_progress',
      progress.map((item) => ({
        ...item,
        enrollment_id: enrollmentId,
        completed_at: item.status === 'completed' ? now : null,
        created_at: now,
        updated_at: now,
      })),
    )
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('lesson_progress', { id: progressIds })
  },
}
