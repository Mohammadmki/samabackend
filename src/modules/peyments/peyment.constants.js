const jalaali = require("jalaali-js");

// مهر تا اسفند، و فروردین و اردیبهشت برای کسی که پیش‌پرداخت نداده
const MONTHS = [
  { month: 7, name: "مهر" },
  { month: 8, name: "آبان" },
  { month: 9, name: "آذر" },
  { month: 10, name: "دی" },
  { month: 11, name: "بهمن" },
  { month: 12, name: "اسفند" },
  { month: 1, name: "فروردین" },
  { month: 2, name: "اردیبهشت" },
];

function getSemesterSchedule(hasPrepayment) {
  const today = jalaali.toJalaali(new Date());
  const schoolYear = today.jm <= 3 ? today.jy - 1 : today.jy;
  const months = hasPrepayment ? MONTHS.slice(0, 6) : MONTHS;

  return months.map(({ month, name }) => {
    const year = month >= 7 ? schoolYear : schoolYear + 1;
    const { gy, gm, gd } = jalaali.toGregorian(year, month, 1);
    const pad = (n) => String(n).padStart(2, "0");

    return { title: `شهریه ${name}`, due_date: `${gy}-${pad(gm)}-${pad(gd)}` };
  });
}

module.exports = { getSemesterSchedule };