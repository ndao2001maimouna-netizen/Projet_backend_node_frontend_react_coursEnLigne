'use strict'

const enrollmentIds = [
  'e0000000-0000-4000-8000-000000000001',
  'e0000000-0000-4000-8000-000000000002',
  'e0000000-0000-4000-8000-000000000003',
  'e0000000-0000-4000-8000-000000000004',
]
const courses = [
  { id: 'c0000000-0000-4000-8000-000000000001', status: 'active' },
  { id: 'c0000000-0000-4000-8000-000000000006', status: 'completed' },
  { id: 'c0000000-0000-4000-8000-000000000007', status: 'cancelled' },
  { id: 'c0000000-0000-4000-8000-000000000008', status: 'pending' },
]

module.exports = {
  async up(queryInterface) {
    const [users] = await queryInterface.sequelize.query(
      "SELECT id FROM users WHERE email = 'learner@cours-alygne.test' LIMIT 1;",
    )
    if (!users || users.length === 0) {
      throw new Error('Le compte apprenant de démonstration est introuvable.')
    }

    const courseIds = courses.map((course) => course.id)
    const [existingCourses] = await queryInterface.sequelize.query(
      'SELECT id FROM courses WHERE id IN (:courseIds);',
      { replacements: { courseIds } },
    )
    if (existingCourses.length !== courses.length) {
      throw new Error('Les cours de démonstration doivent être créés avant les inscriptions.')
    }

    await queryInterface.bulkDelete('enrollments', { id: enrollmentIds })

    const now = new Date()
    await queryInterface.bulkInsert(
      'enrollments',
      courses.map((course, index) => ({
        id: enrollmentIds[index],
        user_id: users[0].id,
        course_id: course.id,
        status: course.status,
        enrolled_at: now,
        completed_at: course.status === 'completed' ? now : null,
        created_at: now,
        updated_at: now,
      })),
    )
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('lesson_progress', {
      enrollment_id: enrollmentIds,
    })
    await queryInterface.bulkDelete('enrollments', { id: enrollmentIds })
  },
}
