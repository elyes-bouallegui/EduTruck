"use strict";

const TABLE = "evaluations";

module.exports = {
  async up(queryInterface) {
    const columns = await queryInterface.describeTable(TABLE);

    if (columns.classe) {
      await queryInterface.removeColumn(TABLE, "classe");
    }
  },

  async down(queryInterface, Sequelize) {
    const columns = await queryInterface.describeTable(TABLE);

    if (!columns.classe) {
      await queryInterface.addColumn(TABLE, "classe", {
        type: Sequelize.STRING(50),
        allowNull: true,
      });
    }
  },
};
