/* Mock data. Money is stored in paise (integers) to avoid rounding errors. */
const ACCOUNTS = [
  { id: 'cash', name: 'Cash Wallet', kind: 'cash', opening: 450000 },
  { id: 'sbi', name: 'SBI Savings', kind: 'bank', opening: 3825000 },
  { id: 'hdfc', name: 'HDFC Salary', kind: 'bank', opening: 6240000 },
  { id: 'canara', name: 'Canara Current', kind: 'bank', opening: -125000 },
  { id: 'sbi-debit', name: 'SBI Debit Card', kind: 'debit', opening: 0, linkedId: 'sbi' },
  { id: 'icici', name: 'ICICI Credit Card', kind: 'credit', opening: 842000, limit: 10000000 },
]
const EXPENSE_CATEGORIES = { Food: ['Breakfast', 'Lunch', 'Dinner', 'Snacks', 'Groceries'], Transportation: ['Fuel', 'Bus', 'Cab', 'Auto'], Shopping: ['Clothing', 'Electronics', 'Household'], Education: ['Books', 'Courses', 'Stationery'], Entertainment: ['Movies', 'Subscriptions', 'Games'], Bills: ['Rent', 'Electricity', 'Mobile', 'Internet'], Other: [] }
const INCOME_CATEGORIES = { Salary: [], Freelance: [], Interest: [], Refund: [], Gift: [], Other: [] }
const DAILY_LIMIT = 150000
const BUDGETS = { Food: 600000, Transportation: 300000, Shopping: 500000, Entertainment: 150000 }
/* Dates are generated relative to now, so there is always data for "today". */
function seedTransactions(now = new Date()) {
  const out = []
  const add = (at, type, title, rupees, account, category, extra = {}) => out.push({ id: `seed-${out.length}`, type, title, amount: rupees * 100, account, category, ...extra, occurredAt: at.toISOString(), createdAt: at.toISOString() })
  const y = now.getFullYear(), m = now.getMonth(), d = now.getDate(), midnight = new Date(y, m, d).getTime()
  const today = f => new Date(midnight + (now.getTime() - midnight) * f)
  const ago = (days, hour) => new Date(y, m, d - days, hour, 15)
  const onDate = (date, hour) => new Date(Math.min(new Date(y, m, date, hour).getTime(), midnight))
  add(today(0.42), 'expense', 'Breakfast at canteen', 80, 'cash', 'Food', { subcategory: 'Breakfast' })
  add(today(0.48), 'expense', 'Bus pass top-up', 200, 'sbi-debit', 'Transportation', { subcategory: 'Bus' })
  add(today(0.57), 'transfer', 'ATM withdrawal', 2000, 'sbi', 'Transfer', { to: 'cash' })
  add(today(0.66), 'expense', 'Lunch with classmates', 340, 'cash', 'Food', { subcategory: 'Lunch', notes: 'Split later with Karthik' })
  add(today(0.73), 'lend', 'Lent for lab record', 500, 'cash', 'Lending', { party: 'Karthik' })
  add(today(0.81), 'expense', 'Technical reference book', 649, 'icici', 'Education', { subcategory: 'Books' })
  add(today(0.9), 'income', 'Freelance website fix', 3500, 'sbi', 'Freelance', { notes: 'Advance payment' })
  add(today(0.96), 'expense', 'Movie tickets', 360, 'sbi-debit', 'Entertainment', { subcategory: 'Movies' })
  add(ago(1, 20), 'expense', 'Dinner', 260, 'cash', 'Food', { subcategory: 'Dinner' })
  add(ago(1, 18), 'expense', 'Petrol', 500, 'sbi-debit', 'Transportation', { subcategory: 'Fuel' })
  add(ago(1, 11), 'transfer', 'Credit card bill payment', 5000, 'hdfc', 'Transfer', { to: 'icici', notes: 'Not counted as an expense' })
  add(ago(2, 17), 'borrow', 'Borrowed for exam fee', 3000, 'sbi', 'Borrowing', { party: 'Priya' })
  add(ago(2, 13), 'expense', 'Exam registration', 2850, 'sbi', 'Education', { subcategory: 'Courses' })
  add(ago(4, 19), 'expense', 'Groceries', 1240, 'icici', 'Food', { subcategory: 'Groceries' })
  add(ago(5, 10), 'repayment', 'Arun paid back', 800, 'cash', 'Repayment', { party: 'Arun', direction: 'received' })
  add(onDate(1, 9), 'income', 'Monthly stipend', 25000, 'hdfc', 'Salary')
  add(onDate(2, 10), 'expense', 'Room rent', 6500, 'hdfc', 'Bills', { subcategory: 'Rent' })
  add(onDate(5, 16), 'expense', 'Mobile recharge', 349, 'sbi', 'Bills', { subcategory: 'Mobile' })
  add(onDate(7, 12), 'expense', 'Winter jacket', 1899, 'icici', 'Shopping', { subcategory: 'Clothing' })
  return out
}
