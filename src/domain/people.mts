/** The made-up people used by users.run.mts and backup.run.mts. */
export type P = any;
const WK = [1, 2, 3, 4, 5];
const person = (name: string, from: string, x: P): P => ({
  from,
  p: {
    name, region: 'US', country: 'United States', currency: 'USD', payday: 1, payFrequency: 'monthly', payAnchor: null, workDays: WK,
    incomes: [], irregularIncome: false, bills: [], emis: [], routineMonthly: 0, routineItems: [], savingsMonthly: 0, weekendWeight: 1.6,
    dayExtras: [], start: null, goals: [], debts: [], customCategories: [],
    reminders: { morning: false, morningAt: '08:30', evening: false, eveningAt: '21:00', quietWeekends: false }, ...x,
  },
});
export const amt = (name: string, amount: number, dueDay = 1, more = {}) => ({ id: name, name, amount, dueDay, ...more });
const goal = (name: string, amount: number, targetDate: string, createdAt: string, saved = 0) => ({ id: name, name, amount, saved, targetDate, createdAt });
const IN = { region: 'IN', country: 'India', currency: 'INR' };
export const PEOPLE: P[] = [
  person('Maya, US, paid on the 1st', '2026-11-01', { incomes: [amt('Pay', 4200)], bills: [amt('Rent', 1450, 3), amt('Phone', 60, 22)], emis: [amt('Car', 310.5, 20)], savingsMonthly: 300, routineMonthly: 400 }),
  person('Arjun, India, Wednesday badminton', '2026-11-01', { ...IN, incomes: [amt('Salary', 80000)], bills: [amt('Rent', 13000, 5)], emis: [amt('Bike', 20000, 10)], routineMonthly: 12000, savingsMonthly: 10000, dayExtras: [{ id: 'w', weekday: 3, amount: 200, label: 'Badminton' }] }),
  person('Tom, UK, paid on the 31st', '2027-01-20', { region: 'OTHER', country: 'United Kingdom', currency: 'GBP', payday: 31, incomes: [amt('Pay', 2650.4, 31)], bills: [amt('Rent', 900, 30), amt('Council tax', 141.33, 1)], savingsMonthly: 150 }),
  person('Jess, US, paid weekly', '2026-11-04', { payFrequency: 'weekly', payAnchor: '2026-11-06', incomes: [amt('Wages', 2600)], bills: [amt('Rent', 1100, 1)], routineMonthly: 260 }),
  person('Luis, US, paid every 2 weeks', '2026-10-28', { payFrequency: 'fortnightly', payAnchor: '2026-12-04', incomes: [amt('Wages', 3400)], bills: [amt('Rent', 1250, 1), amt('Internet', 55.99, 14)], savingsMonthly: 100 }),
  person('Grace, US, paid on the 1st and 15th', '2026-11-06', { payFrequency: 'twicemonthly', payday: 1, payday2: 15, incomes: [amt('Wages', 4200)], bills: [amt('Rent', 1350, 1), amt('Phone', 60, 20)], routineMonthly: 480, savingsMonthly: 200, goals: [goal('Trip', 900, '2027-03-20', '2026-11-06')] }),
  person('Dev, US, paid 15th and last day', '2027-01-29', { payFrequency: 'twicemonthly', payday: 15, payday2: 31, incomes: [amt('Wages', 3650.5)], bills: [amt('Rent', 1200, 1)], routineMonthly: 390, dayExtras: [{ id: 'd', weekday: 5, amount: 20, label: 'Friday' }] }),
  person('Aoife, paid on the 24th and 10th', '2026-12-20', { payFrequency: 'twicemonthly', payday: 24, payday2: 10, region: 'OTHER', country: 'Ireland', currency: 'EUR', incomes: [amt('Pay', 3100)], bills: [amt('Rent', 1100, 28)], irregularIncome: true, goals: [goal('Car', 1500, '2027-06-01', '2026-12-20', 100)] }),
  person('Gareth, UK, paid every 4 weeks', '2026-11-19', { payFrequency: 'fourweekly', payAnchor: '2026-11-13', region: 'OTHER', country: 'United Kingdom', currency: 'GBP', incomes: [amt('Wages', 2470.25)], bills: [amt('Rent', 850, 1), amt('Council tax', 160, 5)], routineMonthly: 300, savingsMonthly: 100, goals: [goal('Boiler', 800, '2027-04-10', '2026-11-19')] }),
  person('Priya, freelancer, varied income', '2026-11-05', { payday: 5, incomes: [amt('Clients', 5100, 5)], irregularIncome: true, bills: [amt('Rent', 1500, 1)], savingsMonthly: 250 }),
  person('Sam, bills bigger than income', '2026-11-10', { payday: 10, incomes: [amt('Pay', 1800, 10)], bills: [amt('Rent', 1500, 12), amt('Power', 420, 20)] }),
  person('Nina, no bills at all', '2026-12-15', { payday: 15, incomes: [amt('Stipend', 900, 15)] }),
  person('Omar, UAE, loan ends mid-cycle', '2026-10-25', { region: 'OTHER', country: 'United Arab Emirates', currency: 'AED', payday: 25, workDays: WK, incomes: [amt('Salary', 14000, 25)], bills: [amt('Rent', 5000, 1)], emis: [amt('Loan', 1200, 5, { endDate: '2026-11-05' })] }),
  person('Ella, saving for a trip', '2026-11-15', { incomes: [amt('Pay', 3900)], bills: [amt('Rent', 1300, 1)], payday: 15, goals: [goal('Trip', 1200, '2027-04-20', '2026-11-15T09:00:00')] }),
  person('Kenji, two goals, paid weekly', '2026-11-02', { payFrequency: 'weekly', payAnchor: '2026-11-02', incomes: [amt('Wages', 3000)], bills: [amt('Rent', 1000, 1)], goals: [goal('Laptop', 900, '2027-01-04', '2026-11-02T09:00:00', 100), goal('Gifts', 200, '2026-12-14', '2026-11-02T09:00:00')] }),
  person('Rosa, works weekends', '2026-11-01', { workDays: [0, 5, 6], incomes: [amt('Pay', 2300)], bills: [amt('Rent', 800, 1)], weekendWeight: 0.7 }),
  person('Ben, no fixed work days', '2026-11-01', { workDays: [], incomes: [amt('Pension', 1950)], bills: [amt('Rent', 700, 1)] }),
  person('Dana, joined part-way', '2026-11-18', { incomes: [amt('Pay', 3600)], bills: [amt('Rent', 1200, 1)], join: true }),
  person('Chris, typed what is really left', '2026-11-12', { incomes: [amt('Pay', 3600)], bills: [amt('Rent', 1200, 1)], typed: 310 }),
  person('Ivy, big Friday plans, little money', '2026-11-01', { incomes: [amt('Pay', 1500)], bills: [amt('Rent', 1250, 1)], dayExtras: [{ id: 'f', weekday: 5, amount: 80, label: 'Dinner out' }] }),
  person('Leo, paid on the 29th over February', '2027-01-29', { payday: 29, incomes: [amt('Pay', 2800, 29)], bills: [amt('Rent', 990, 30)], goals: [goal('Bike', 500, '2027-03-29', '2027-01-29T09:00:00')] }),
  person('Zoe, high earner, everything on', '2026-12-20', { payday: 20, incomes: [amt('Salary', 14500, 20), amt('Rental', 1200.55, 2)], bills: [amt('Mortgage', 4100, 1), amt('Childcare', 1800, 5)], emis: [amt('Car', 640.25, 9, { endDate: '2027-01-09' })], routineMonthly: 1100, savingsMonthly: 2500, dayExtras: [{ id: 's', weekday: 6, amount: 120, label: 'Kids club' }, { id: 't', weekday: 2, amount: 35, label: 'Class' }], goals: [goal('Kitchen', 9000, '2027-08-20', '2026-12-20T09:00:00', 2000)] }),
  person('Raj, India, tiny budget', '2026-11-07', { ...IN, payday: 7, incomes: [amt('Salary', 18000, 7)], bills: [amt('Rent', 6000, 8)], routineMonthly: 5500, savingsMonthly: 1000 }),
  person('Amy, clocks change in her cycle', '2027-03-01', { incomes: [amt('Pay', 3100)], bills: [amt('Rent', 1150, 1)], savingsMonthly: 200 }),
  // paid only when work comes in: `gets` = [days after the start, amount]
  person('Nadia, gig driver, no fixed pay', '2026-11-01', { incomes: [amt('Rides', 3000)], irregularIncome: true, receivedFrom: '2026-11-01', bills: [amt('Rent', 900, 3)], emis: [amt('Car', 240, 12)], savingsMonthly: 100, gets: [[0, 820.4], [6, 610], [13, 745.25], [20, 390], [29, 1100], [37, 505.5], [44, 900], [61, 1600]] }),
  person('Theo, freelancer who joined part-way', '2026-11-12', { incomes: [amt('Clients', 4000)], irregularIncome: true, receivedFrom: '2026-11-01', bills: [amt('Rent', 1300, 1)], join: true, gets: [[3, 1900], [25, 2600], [50, 3100]] }),
  person('Lena, tips, typed what is left', '2026-11-10', { incomes: [amt('Tips', 2200)], irregularIncome: true, receivedFrom: '2026-11-01', bills: [amt('Rent', 700, 1)], typed: 260, gets: [[2, 180.75], [9, 220], [21, 1500], [30, 400]] }),
  person('Marco, commission, twice a month', '2026-11-01', { payFrequency: 'twicemonthly', payday: 1, payday2: 15, incomes: [amt('Commission', 3600)], irregularIncome: true, receivedFrom: '2026-11-01', bills: [amt('Rent', 1000, 1)], goals: [goal('Trip', 800, '2027-05-01', '2026-11-01')], gets: [[1, 1500], [14, 900], [33, 2100], [47, 650]] }),
  person('Cora, switched to it in December', '2026-11-05', { incomes: [amt('Shifts', 2900)], irregularIncome: true, receivedFrom: '2026-12-01', bills: [amt('Rent', 850, 1)], gets: [[27, 1400], [40, 1250], [58, 1700]] }),
];
