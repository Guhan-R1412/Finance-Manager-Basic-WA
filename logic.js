/* Accounting rules, dates, formatting and the calculator. No DOM access here. */
const whole = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })
const exact = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 })
const money = paise => (paise % 100 === 0 ? whole : exact).format(paise / 100)
const pad = n => String(n).padStart(2, '0')
/* Local calendar day. toISOString() would give the UTC day, which is wrong in India before 5:30 am. */
const dayKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const inputDateTime = d => `${dayKey(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`
const fromKey = key => new Date(`${key}T00:00:00`)
const shiftDay = (key, days) => { const d = fromKey(key); d.setDate(d.getDate() + days); return dayKey(d) }
const longDate = d => d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const timeOf = iso => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true })
const account = id => ACCOUNTS.find(a => a.id === id)
/* A debit card spends its linked bank's money. */
const sourceId = id => account(id)?.linkedId ?? id
const isInflow = t => t.type === 'income' || t.type === 'borrow' || (t.type === 'repayment' && t.direction === 'received')
/* Cash and bank: available balance. Credit card: amount outstanding. */
function balances(txs) {
  const result = {}
  for (const a of ACCOUNTS) if (a.kind !== 'debit') result[a.id] = a.opening
  const move = (id, delta) => { const real = sourceId(id); result[real] += account(real).kind === 'credit' ? -delta : delta }
  for (const t of txs) {
    if (t.type === 'transfer') { move(t.account, -t.amount); move(t.to, t.amount) }
    else move(t.account, isInflow(t) ? t.amount : -t.amount)
  }
  return result
}
const onDay = (txs, key) => txs.filter(t => dayKey(new Date(t.occurredAt)) === key)
const inMonth = (txs, key) => txs.filter(t => dayKey(new Date(t.occurredAt)).slice(0, 7) === key.slice(0, 7))
/* Only real income and expenses count. Transfers, loans and repayments never do. */
const total = (txs, type) => txs.filter(t => t.type === type).reduce((s, t) => s + t.amount, 0)
const newestFirst = (a, b) => b.occurredAt.localeCompare(a.occurredAt) || b.createdAt.localeCompare(a.createdAt)
function matches(t, query) {
  const q = query.trim().toLowerCase()
  return !q || [t.title, t.category, t.subcategory, t.notes, t.party, account(t.account)?.name, account(t.to)?.name].some(v => v?.toLowerCase().includes(q))
}
function byCategory(txs) {
  const sums = {}
  for (const t of txs) if (t.type === 'expense') sums[t.category] = (sums[t.category] ?? 0) + t.amount
  return Object.entries(sums).sort((a, b) => b[1] - a[1])
}
function buildAlerts(txs, today) {
  const list = [], bal = balances(txs), spent = total(onDay(txs, today), 'expense')
  if (spent >= DAILY_LIMIT) list.push({ high: true, title: 'Daily spending limit reached', detail: `${money(spent)} spent of ${money(DAILY_LIMIT)}` })
  for (const [category, amount] of byCategory(inMonth(txs, today))) {
    const budget = BUDGETS[category]
    if (budget && amount >= budget * 0.8) list.push({ high: amount >= budget, title: `${category} budget ${amount >= budget ? 'exceeded' : 'nearly used'}`, detail: `${money(amount)} of ${money(budget)} this month` })
  }
  list.push({ high: false, title: 'Pending repayment', detail: `${money(300000)} to Priya, due in 5 days (sample)` })
  for (const a of ACCOUNTS) if ((a.kind === 'cash' || a.kind === 'bank') && bal[a.id] < 50000) list.push({ high: bal[a.id] < 0, title: bal[a.id] < 0 ? 'Negative balance' : 'Low account balance', detail: `${a.name}: ${money(bal[a.id])}` })
  return list
}
/* + - * / with precedence, without eval(). Returns null if incomplete or invalid. */
function evaluate(input) {
  const src = input.replace(/[,\s₹]/g, '').replace(/[×x]/g, '*').replace(/÷/g, '/').replace(/−/g, '-')
  const tokens = src.match(/\d+\.?\d*|\.\d+|[+\-*/]/g)
  if (!tokens || tokens.join('') !== src) return null
  let i = 0
  const number = () => { const t = tokens[i++]; return t === '-' ? -number() : /\d/.test(t ?? '') ? Number(t) : NaN }
  const term = () => { let v = number(); while (tokens[i] === '*' || tokens[i] === '/') v = tokens[i++] === '*' ? v * number() : v / number(); return v }
  let result = term()
  while (tokens[i] === '+' || tokens[i] === '-') result = tokens[i++] === '+' ? result + term() : result - term()
  return i === tokens.length && Number.isFinite(result) ? Math.round((result + Number.EPSILON) * 100) / 100 : null
}
