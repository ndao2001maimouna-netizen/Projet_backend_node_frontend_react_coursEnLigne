'use strict'

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.changeColumn('enrollments', 'status', {
      type: Sequelize.ENUM('pending', 'active', 'completed', 'cancelled'),
      allowNull: false,
      defaultValue: 'pending',
    })
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.sequelize.query(
      "UPDATE enrollments SET status = 'cancelled' WHERE status = 'pending';",
    )
    await queryInterface.changeColumn('enrollments', 'status', {
      type: Sequelize.ENUM('active', 'completed', 'cancelled'),
      allowNull: false,
      defaultValue: 'active',
    })
  },
}
