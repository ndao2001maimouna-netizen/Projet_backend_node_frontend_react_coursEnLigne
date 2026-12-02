'use strict';

const courseId = 'c0000000-0000-4000-8000-000000000001';
const moduleIds = [
  'c0000000-0000-4000-8000-000000000002',
  'c0000000-0000-4000-8000-000000000003',
];
const lessonIds = [
  'c0000000-0000-4000-8000-000000000004',
  'c0000000-0000-4000-8000-000000000005',
];

module.exports = {
  async up(queryInterface) {
    const [users] = await queryInterface.sequelize.query(
      `SELECT id FROM users WHERE role = 'teacher' LIMIT 1;`
    );
    if (!users || users.length === 0) {
      throw new Error('Aucun enseignant trouvé dans la table users');
    }
    const teacherId = users[0].id;
    const now = new Date();

    await queryInterface.bulkInsert('courses', [
      {
        id: courseId,
        title: 'Introduction à TypeScript et Node.js',
        description: 'Apprendre les bases de TypeScript et Node.js.',
        status: 'publier',
        categorie: 'dev',
        teacher_id: teacherId,
        niveau: 'Licence 1',
        published_at: now,
        created_at: now,
        updated_at: now,
      },
    ]);

    await queryInterface.bulkInsert('modules', [
      {
        id: moduleIds[0],
        course_id: courseId,
        title: 'Découvrir TypeScript',
        description: 'Les bases du typage et de la configuration.',
        position: 1,
        created_at: now,
        updated_at: now,
      },
      {
        id: moduleIds[1],
        course_id: courseId,
        title: 'Créer un serveur Node.js',
        description: 'Les fondamentaux de Node.js.',
        position: 2,
        created_at: now,
        updated_at: now,
      },
    ]);

    await queryInterface.bulkInsert('lessons', [
      {
        id: lessonIds[0],
        module_id: moduleIds[0],
        title: 'Types et interfaces',
        content: 'Présentation des types, interfaces et annotations en TypeScript.',
        position: 1,
        created_at: now,
        updated_at: now,
      },
      {
        id: lessonIds[1],
        module_id: moduleIds[1],
        title: 'Première application Node.js',
        content: 'Créer et exécuter une première application avec Node.js.',
        position: 1,
        created_at: now,
        updated_at: now,
      },
    ]);
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('lessons', { id: lessonIds });
    await queryInterface.bulkDelete('modules', { id: moduleIds });
    await queryInterface.bulkDelete('courses', { id: courseId });
  },
};
