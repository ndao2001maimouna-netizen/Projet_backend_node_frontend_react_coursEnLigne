'use strict';

const courseIds = [
  'c0000000-0000-4000-8000-000000000006',
  'c0000000-0000-4000-8000-000000000007',
  'c0000000-0000-4000-8000-000000000008',
];
const moduleIds = [
  'c0000000-0000-4000-8000-000000000009',
  'c0000000-0000-4000-8000-000000000010',
  'c0000000-0000-4000-8000-000000000011',
  'c0000000-0000-4000-8000-000000000012',
  'c0000000-0000-4000-8000-000000000013',
  'c0000000-0000-4000-8000-000000000014',
];
const lessonIds = [
  'c0000000-0000-4000-8000-000000000015',
  'c0000000-0000-4000-8000-000000000016',
  'c0000000-0000-4000-8000-000000000017',
  'c0000000-0000-4000-8000-000000000018',
  'c0000000-0000-4000-8000-000000000019',
  'c0000000-0000-4000-8000-000000000020',
  'c0000000-0000-4000-8000-000000000021',
  'c0000000-0000-4000-8000-000000000022',
  'c0000000-0000-4000-8000-000000000023',
  'c0000000-0000-4000-8000-000000000024',
  'c0000000-0000-4000-8000-000000000025',
  'c0000000-0000-4000-8000-000000000026',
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
    const courses = [
      {
        id: courseIds[0],
        title: 'HTML et CSS : créer ses premières pages web',
        description: 'Découvrir HTML et CSS pour structurer et mettre en forme des pages web.',
        niveau: 'Débutant',
      },
      {
        id: courseIds[1],
        title: 'JavaScript : les bases du langage',
        description: 'Apprendre les fondamentaux de JavaScript et rendre les pages web interactives.',
        niveau: 'Débutant',
      },
      {
        id: courseIds[2],
        title: 'Créer des interfaces avec React',
        description: 'Découvrir les composants et les bases de la création d’interfaces avec React.',
        niveau: 'Intermédiaire',
      },
    ];

    const [existingCourses] = await queryInterface.sequelize.query(
      'SELECT id FROM courses WHERE id IN (:courseIds);',
      { replacements: { courseIds } },
    );
    const existingCourseIds = new Set(existingCourses.map((course) => course.id));
    const missingCourses = courses.filter((course) => !existingCourseIds.has(course.id));
    if (missingCourses.length > 0) {
      await queryInterface.bulkInsert(
        'courses',
        missingCourses.map((course) => ({
        ...course,
        status: 'publier',
        categorie: 'dev',
        teacher_id: teacherId,
        published_at: now,
        created_at: now,
        updated_at: now,
        }))
      );
    }

    const courseModules = [
      {
        courseIndex: 0,
        title: 'Les bases du HTML',
        description: 'Structurer des pages web avec les éléments HTML essentiels.',
        lessons: [
          ['Écrire une première page HTML', 'Créer le squelette d’une page avec les balises principales.'],
          ['Organiser le contenu', 'Utiliser les titres, paragraphes, liens et listes.'],
        ],
      },
      {
        courseIndex: 0,
        title: 'Les bases du CSS',
        description: 'Mettre en forme une page et adapter son affichage.',
        lessons: [
          ['Sélecteurs et couleurs', 'Cibler des éléments et appliquer des styles simples.'],
          ['Mise en page responsive', 'Organiser les blocs et adapter la page aux écrans mobiles.'],
        ],
      },
      {
        courseIndex: 1,
        title: 'Fondamentaux de JavaScript',
        description: 'Découvrir les valeurs, variables et structures de contrôle.',
        lessons: [
          ['Variables et types', 'Déclarer des variables et manipuler les types de base.'],
          ['Conditions et boucles', 'Contrôler le déroulement du programme.'],
        ],
      },
      {
        courseIndex: 1,
        title: 'Fonctions et interactions',
        description: 'Réutiliser du code et réagir aux actions dans une page web.',
        lessons: [
          ['Créer des fonctions', 'Définir des fonctions avec paramètres et valeurs de retour.'],
          ['Écouter les événements', 'Réagir aux interactions de l’utilisateur dans le navigateur.'],
        ],
      },
      {
        courseIndex: 2,
        title: 'Composants React',
        description: 'Construire une interface à partir de composants réutilisables.',
        lessons: [
          ['Découvrir JSX', 'Écrire le rendu d’un composant avec JSX.'],
          ['Composer une interface', 'Réutiliser des composants et leur transmettre des props.'],
        ],
      },
      {
        courseIndex: 2,
        title: 'État et interactions',
        description: 'Créer des interfaces qui réagissent aux actions des utilisateurs.',
        lessons: [
          ['Gérer l’état local', 'Mettre à jour l’interface avec useState.'],
          ['Champs et événements', 'Relier les formulaires et événements à l’état React.'],
        ],
      },
    ];

    const modules = [];
    const lessons = [];
    let lessonIndex = 0;
    courseModules.forEach((module, index) => {
      const moduleId = moduleIds[index];
      modules.push({
        id: moduleId,
        course_id: courseIds[module.courseIndex],
        title: module.title,
        description: module.description,
        position: index % 2 + 1,
        created_at: now,
        updated_at: now,
      });

      module.lessons.forEach(([title, content], position) => {
        lessons.push({
          id: lessonIds[lessonIndex],
          module_id: moduleId,
          title,
          content,
          position: position + 1,
          created_at: now,
          updated_at: now,
        });
        lessonIndex += 1;
      });
    });

    const [existingModules] = await queryInterface.sequelize.query(
      'SELECT id FROM modules WHERE id IN (:moduleIds);',
      { replacements: { moduleIds } },
    );
    const existingModuleIds = new Set(existingModules.map((module) => module.id));
    const missingModules = modules.filter((module) => !existingModuleIds.has(module.id));
    if (missingModules.length > 0) {
      await queryInterface.bulkInsert('modules', missingModules);
    }

    const [existingLessons] = await queryInterface.sequelize.query(
      'SELECT id FROM lessons WHERE id IN (:lessonIds);',
      { replacements: { lessonIds } },
    );
    const existingLessonIds = new Set(existingLessons.map((lesson) => lesson.id));
    const missingLessons = lessons.filter((lesson) => !existingLessonIds.has(lesson.id));
    if (missingLessons.length > 0) {
      await queryInterface.bulkInsert('lessons', missingLessons);
    }
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('lessons', { id: lessonIds });
    await queryInterface.bulkDelete('modules', { id: moduleIds });
    await queryInterface.bulkDelete('courses', { id: courseIds });
  },
};
