'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('course_live_sessions', 'access_mode', {
      type: Sequelize.STRING(20),
      allowNull: false,
      defaultValue: 'enrolled',
    });
    await queryInterface.addColumn('course_live_sessions', 'invite_token_hash', {
      type: Sequelize.STRING(64),
      allowNull: true,
    });
    await queryInterface.addIndex('course_live_sessions', ['invite_token_hash'], {
      unique: true,
      name: 'course_live_sessions_invite_token_hash_uq',
    });

    await queryInterface.createTable('course_live_access_requests', {
      id: {
        type: Sequelize.UUID,
        allowNull: false,
        primaryKey: true,
      },
      course_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'courses', key: 'id' },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },
      room_name: {
        type: Sequelize.STRING(100),
        allowNull: false,
      },
      display_name: {
        type: Sequelize.STRING(80),
        allowNull: false,
      },
      participant_identity: {
        type: Sequelize.UUID,
        allowNull: false,
      },
      request_token_hash: {
        type: Sequelize.STRING(64),
        allowNull: false,
      },
      status: {
        type: Sequelize.STRING(20),
        allowNull: false,
        defaultValue: 'pending',
      },
      expires_at: {
        type: Sequelize.DATE,
        allowNull: false,
      },
      decided_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
      },
    });
    await queryInterface.addIndex('course_live_access_requests', ['request_token_hash'], {
      unique: true,
      name: 'course_live_access_requests_token_hash_uq',
    });
    await queryInterface.addIndex(
      'course_live_access_requests',
      ['room_name', 'status', 'expires_at'],
      { name: 'course_live_access_requests_room_status_expiry_idx' },
    );
  },

  async down(queryInterface) {
    await queryInterface.dropTable('course_live_access_requests');
    await queryInterface.removeIndex(
      'course_live_sessions',
      'course_live_sessions_invite_token_hash_uq',
    )
    await queryInterface.removeColumn('course_live_sessions', 'invite_token_hash');
    await queryInterface.removeColumn('course_live_sessions', 'access_mode');
  },
};
