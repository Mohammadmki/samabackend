const autoBind = require("auto-bind");
const createHttpError = require("http-errors");
const { Op } = require("sequelize");
const sequelize = require("../../config/sequelize.config");
const PeymentModel = require("./peyment.model");
const StudentModel = require("../studendts/student.model");
const { getSemesterSchedule } = require("./peyment.constants");

class peymentService {
  #model;
  #studentmodel;

  constructor() {
    autoBind(this);
    this.#model = PeymentModel;
    this.#studentmodel = StudentModel;
  }

  #checkAdmin(user) {
    if (user?.role !== "admin") {
      throw new createHttpError.Forbidden("شما به این بخش دسترسی ندارید");
    }
  }

  #calculateAmount(amount, traffic_percent) {
    const numericAmount = Number(amount);
    const numericTraffic = Number(traffic_percent || 0);

    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      throw new createHttpError.BadRequest("مبلغ نامعتبر است");
    }
    if (!Number.isInteger(numericTraffic) || numericTraffic < 0) {
      throw new createHttpError.BadRequest("درصد ترافیک نامعتبر است");
    }

    return {
      amount: Math.ceil(numericAmount + (numericAmount * numericTraffic) / 100),
      traffic_percent: numericTraffic,
    };
  }

  async #findStudent(id, options = {}) {
    const studentId = Number(id);
    if (!Number.isInteger(studentId) || studentId <= 0) {
      throw new createHttpError.BadRequest("شناسه دانش آموز نامعتبر است");
    }
    const student = await this.#studentmodel.findByPk(studentId, options);
    if (!student) {
      throw new createHttpError.NotFound("دانش آموز یافت نشد");
    }
    return student;
  }

  async #findPayment(id) {
    const payment = await this.#model.findByPk(Number(id) || 0);
    if (!payment) {
      throw new createHttpError.NotFound("رسید یافت نشد");
    }
    return payment;
  }

  async checkLastpeyment(student_id) {
    const lastpayment = await this.#model.findOne({
      where: { student_id },
      order: [["createdAt", "DESC"], ["id", "DESC"]],
    });

    await this.#studentmodel.update(
      { last_payment_status: lastpayment ? lastpayment.status : "nopay" },
      { where: { id: student_id } }
    );
  }

  async addpeyment({ student_id, title, amount, description, traffic_percent, user }) {
    this.#checkAdmin(user);
    const student = await this.#findStudent(student_id);

    const result = await this.#model.create({
      student_id: student.id,
      title,
      description,
      ...this.#calculateAmount(amount, traffic_percent),
    });

    await this.checkLastpeyment(student.id);
    return result;
  }

  async addSemesterPeyments({ student_id, amount, traffic_percent, description, has_prepayment, user }) {
    this.#checkAdmin(user);

    if (typeof has_prepayment !== "boolean") {
      throw new createHttpError.BadRequest("وضعیت پیش پرداخت را مشخص کنید");
    }

    const price = this.#calculateAmount(amount, traffic_percent);
const schedule = getSemesterSchedule(has_prepayment);

    const result = await sequelize.transaction(async (transaction) => {
      const student = await this.#findStudent(student_id, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });

      const exists = await this.#model.findOne({
        where: {
          student_id: student.id,
          title: { [Op.in]: schedule.map((i) => i.title) },
          due_date: { [Op.in]: schedule.map((i) => i.due_date) },
          status: { [Op.ne]: "deleted" },
        },
        transaction,
      });
      if (exists) {
        throw new createHttpError.Conflict("فیش‌های این دوره قبلاً ساخته شده‌اند");
      }

      const items = schedule.map((item) => ({
        ...item,
        ...price,
        student_id: student.id,
        description,
      }));

      return this.#model.bulkCreate(items, { transaction, validate: true });
    });

    await this.checkLastpeyment(Number(student_id));
    return result;
  }

  async updatepeyment({ user, id, title, student_id, amount, description, traffic_percent }) {
    this.#checkAdmin(user);
    const payment = await this.#findPayment(id);

    if (payment.student_id !== Number(student_id)) {
      throw new createHttpError.BadRequest("شناسه دانش آموز نامعتبر است");
    }

    await payment.update({
      title,
      description,
      ...this.#calculateAmount(amount, traffic_percent),
    });

    await this.checkLastpeyment(payment.student_id);
    return payment;
  }

  async deletepeyment(id, user) {
    this.#checkAdmin(user);
    const payment = await this.#findPayment(id);

    if (!["failed", "pending"].includes(payment.status)) {
      throw new createHttpError.BadRequest("رسید پرداخت شده را نمی‌توان حذف کرد");
    }

    await payment.destroy();
    await this.checkLastpeyment(payment.student_id);
  }

  async findpeyment(id, user) {
    const payment = await this.#findPayment(id);

    if (user?.role !== "admin") {
      const student = await this.#studentmodel.findByPk(payment.student_id);
      if (!student || student.user_id !== user?.id) {
        throw new createHttpError.Forbidden("شما به این بخش دسترسی ندارید");
      }
    }

    return payment;
  }

  async getallpeyment(query, user) {
    this.#checkAdmin(user);

    const { student_id, status, title } = query;
    const page = Math.max(parseInt(query.page, 10) || 1, 1);
    const limit = 20;
    const where = {};

    if (student_id) where.student_id = student_id;
    if (status) where.status = status;
    if (title) where.title = { [Op.like]: `%${title}%` };

    const { rows, count } = await this.#model.findAndCountAll({
      where,
      limit,
      offset: (page - 1) * limit,
      order: [["due_date", "ASC"], ["id", "ASC"]],
    });

    return {
      total: count,
      peyments: rows,
      pagination: { totalItems: count, currentPage: page, totalPages: Math.ceil(count / limit) },
    };
  }

  async getstudenpaid({ studentid, user }) {
    const student = await this.#findStudent(studentid);

    if (user?.role !== "admin" && student.user_id !== user?.id) {
      throw new createHttpError.Forbidden("شما به این بخش دسترسی ندارید");
    }

    return this.#model.findAll({
      where: { student_id: student.id },
      order: [["due_date", "ASC"], ["id", "ASC"]],
    });
  }

  async changestatus(id, user, status) {
    this.#checkAdmin(user);
    const validStatus = ["pending", "failed", "deleted", "driver", "card_to_card"];

    if (!validStatus.includes(status)) {
      throw new createHttpError.BadRequest(`وضعیت باید یکی از این موارد باشد: ${validStatus.join(", ")}`);
    }

    const payment = await this.#findPayment(id);
    await payment.update({ status });
    await this.checkLastpeyment(payment.student_id);
  }
}

module.exports = new peymentService();