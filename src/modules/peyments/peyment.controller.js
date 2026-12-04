const autoBind = require("auto-bind");
const peymentService = require("./peyment.service");

class peymentController {
  #service;

  constructor() {
    autoBind(this);
    this.#service = peymentService;
  }

  async addpeyment(req, res, next) {
    try {
      await this.#service.addpeyment({ ...req.body, user: req.user });
      res.status(200).json({ message: "فیش با موفقیت افزوده شد" });
    } catch (error) {
      next(error);
    }
  }

  async addSemesterPeyments(req, res, next) {
    try {
      const peyments = await this.#service.addSemesterPeyments({ ...req.body, user: req.user });
      res.status(200).json({ message: "فیش‌ها با موفقیت ساخته شدند", peyments });
    } catch (error) {
      next(error);
    }
  }

  async updatepeyment(req, res, next) {
    try {
      await this.#service.updatepeyment({ ...req.body, id: req.params.id, user: req.user });
      res.status(200).json({ message: "رسید با موفقیت ویرایش شد" });
    } catch (error) {
      next(error);
    }
  }

  async deletepeyment(req, res, next) {
    try {
      await this.#service.deletepeyment(req.params.id, req.user);
      res.status(200).json({ message: "رسید با موفقیت حذف شد" });
    } catch (error) {
      next(error);
    }
  }

  async findpeyment(req, res, next) {
    try {
      const data = await this.#service.findpeyment(req.params.id, req.user);
      res.status(200).json({ data });
    } catch (error) {
      next(error);
    }
  }

  async getallpeyment(req, res, next) {
    try {
      const result = await this.#service.getallpeyment(req.query, req.user);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }

  async getstudenpaid(req, res, next) {
    try {
      const payments = await this.#service.getstudenpaid({ studentid: req.params.id, user: req.user });
      res.status(200).json({ payments });
    } catch (error) {
      next(error);
    }
  }

  async changestatus(req, res, next) {
    try {
      await this.#service.changestatus(req.params.id, req.user, req.body.status);
      res.status(200).json({ message: "وضعیت فیش تغییر کرد" });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new peymentController();