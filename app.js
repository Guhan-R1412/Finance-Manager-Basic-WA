/* UI: rendering and events. State lives in memory and resets on reload. */
const NAV = [['', 'Dashboard', 'dashboard'], ['transactions', 'Transactions', 'list'], ['accounts', 'Accounts', 'wallet'], ['categories', 'Categories', 'tags'], ['transfers', 'Transfers', 'swap'], ['budgets', 'Budgets and Alerts', 'bellRing'], ['lending', 'Borrowing and Lending', 'coins'], ['interest', 'Interest Calculator', 'calc'], ['reports', 'Reports', 'chart'], ['settings', 'Settings', 'settings']]
const TYPES = { expense: ['Expense', 'up'], income: ['Income', 'down'], transfer: ['Transfer', 'swap'], borrow: ['Borrow', 'coins'], lend: ['Lend', 'shake'], repayment: ['Repayment', 'undo'] }
const FIXED = { transfer: 'Transfer', borrow: 'Borrowing', lend: 'Lending', repayment: 'Repayment' }
const FILTERS = { All: () => true, Income: t => t.type === 'income', Expenses: t => t.type === 'expense', Transfers: t => t.type === 'transfer', Borrowing: t => t.type === 'borrow' || (t.type === 'repayment' && t.direction === 'paid'), Lending: t => t.type === 'lend' || (t.type === 'repayment' && t.direction === 'received') }
const KINDS = { cash: ['Cash', 'cash'], bank: ['Bank account', 'bank'], debit: ['Debit card', 'debit'], credit: ['Credit card', 'credit'] }
const $ = s => document.querySelector(s)
/* All user text goes through esc() before it is put into HTML. */
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
let txs = seedTransactions()
let today = dayKey(new Date())
const state = { date: today, filter: 'All', type: 'expense', editing: null, openedAt: '', deleted: null, toastTimer: 0 }
const form = $('#entry-form')
const field = name => form.elements.namedItem(name)
function alertItems(list) {
  return list.map(a => `<li class="row"><span class="${a.high ? 'expense' : 'borrow'}">${icon(a.high ? 'alert' : 'warn', 16)}</span><div><div class="name">${esc(a.title)}</div><div class="muted small">${esc(a.detail)}</div></div></li>`).join('')
}
function txRow(t) {
  const color = t.type === 'repayment' ? (t.direction === 'paid' ? 'borrow' : 'lend') : t.type
  const sign = t.type === 'transfer' ? '' : isInflow(t) ? '+' : '−'
  const meta = [FIXED[t.type] ? null : t.category + (t.subcategory ? ` / ${t.subcategory}` : ''), t.party, account(t.account).name + (t.to ? ` → ${account(t.to).name}` : ''), timeOf(t.occurredAt)].filter(Boolean).join(' · ')
  return `<li class="row" data-id="${t.id}"><span class="type-icon ${color}">${icon(TYPES[t.type][1], 15)}</span>
    <div class="grow"><div class="name truncate">${esc(t.title)}</div><div class="muted small"><b class="${color}">${TYPES[t.type][0]}${t.type === 'repayment' ? ` ${t.direction}` : ''}</b> · ${esc(meta)}</div>${t.notes ? `<div class="muted small truncate"><i>${esc(t.notes)}</i></div>` : ''}</div>
    <div class="row-end"><span class="money ${color}">${sign}${money(t.amount)}</span><span><button type="button" class="icon-btn" data-action="edit" aria-label="Edit ${esc(t.title)}">${icon('pencil', 14)}</button><button type="button" class="icon-btn" data-action="delete" aria-label="Delete ${esc(t.title)}">${icon('trash', 14)}</button></span></div></li>`
}
function render() {
  const bal = balances(txs), month = inMonth(txs, today), isToday = state.date === today
  $('#today-text').textContent = longDate(new Date())
  const available = ACCOUNTS.filter(a => a.kind === 'cash' || a.kind === 'bank').reduce((s, a) => s + bal[a.id], 0)
  const cards = [['Total Available Balance', available, 'Cash and bank accounts', 'wallet', available < 0 ? 'expense' : ''], ["Today's Expenses", total(onDay(txs, today), 'expense'), 'Excludes transfers and loans', 'up', 'expense'], ['Monthly Expenses', total(month, 'expense'), 'This calendar month', 'chart', 'expense'], ['Monthly Income', total(month, 'income'), 'This calendar month', 'down', 'income']]
  $('#summary').innerHTML = cards.map(([label, value, hint, ic, color]) => `<div class="card"><div class="card-label"><span>${label}</span>${icon(ic, 15)}</div><div class="value ${color}">${money(value)}</div><div class="muted small">${hint}</div></div>`).join('')
  const day = onDay(txs, state.date).sort(newestFirst)
  const shown = day.filter(t => FILTERS[state.filter](t) && matches(t, $('#day-q').value))
  $('#list-title').textContent = isToday ? "Today's Transactions" : 'Transactions'
  $('#list-sub').textContent = `${longDate(fromKey(state.date))} · spent ${money(total(day, 'expense'))} · received ${money(total(day, 'income'))}`
  $('#date').value = state.date
  $('#go-today').hidden = isToday
  $('#filters').innerHTML = Object.entries(FILTERS).map(([name, test]) => `<button type="button" class="btn" data-filter="${name}" aria-pressed="${name === state.filter}">${name} <span>${day.filter(test).length}</span></button>`).join('')
  $('#tx-list').innerHTML = shown.length ? shown.map(txRow).join('') : `<li class="empty"><p class="name">${day.length ? 'No matching transactions' : 'No transactions on this day'}</p><p class="muted small">${day.length ? 'Try a different filter or search term.' : 'Record one to see it here.'}</p><button type="button" class="btn" data-action="${day.length ? 'clear' : 'add'}">${day.length ? 'Clear filters' : 'Add Transaction'}</button></li>`
  $('#accounts').innerHTML = ACCOUNTS.map(a => {
    const linked = account(a.linkedId), value = bal[a.id]
    const sub = KINDS[a.kind][0] + (linked ? ` · draws from ${linked.name}` : '') + (a.limit ? ` · limit ${money(a.limit)}` : '')
    return `<li class="row">${icon(KINDS[a.kind][1], 16)}<div class="grow"><div class="name truncate">${a.name}</div><div class="muted small truncate">${sub}</div></div><div class="right">${linked ? '<span class="muted small">Linked</span>' : `<div class="money ${a.kind !== 'credit' && value < 0 ? 'expense' : ''}">${money(value)}</div><div class="muted small">${a.kind === 'credit' ? 'Outstanding' : 'Available'}</div>`}</div></li>`
  }).join('')
  const rows = byCategory(onDay(txs, state.date)), spent = total(onDay(txs, state.date), 'expense')
  $('#breakdown-title').textContent = `${isToday ? "Today's" : "Day's"} expense breakdown`
  $('#breakdown-total').textContent = money(spent)
  $('#breakdown').innerHTML = rows.length ? rows.map(([name, amount]) => `<li><div class="split"><b>${esc(name)}</b><span class="muted">${money(amount)} · ${Math.round(amount / spent * 100)}%</span></div><div class="bar"><div style="width:${amount / spent * 100}%"></div></div></li>`).join('') : '<li class="muted">No expenses recorded.</li>'
  const alerts = buildAlerts(txs, today)
  $('#alerts').innerHTML = $('#header-alerts').innerHTML = alertItems(alerts)
  $('#alert-count').textContent = alerts.length
}
/* ---- Entry panel ---- */
const options = list => list.map(a => `<option value="${a.id}">${a.name}</option>`).join('')
const datalist = (id, values) => { $(`#${id}`).innerHTML = [...new Set(values)].map(v => `<option value="${esc(v)}"></option>`).join('') }
const history_ = () => [...txs].sort(newestFirst).filter(t => t.type === state.type)
function setType(type) {
  state.type = type
  const current = field('account').value
  const usable = ACCOUNTS.filter(a => type === 'expense' || a.kind !== 'credit')
  field('account').innerHTML = options(usable)
  field('account').value = usable.some(a => a.id === current) ? current : 'cash'
  $('#types').innerHTML = Object.entries(TYPES).map(([key, [label]]) => `<button type="button" class="btn ${key}" data-type="${key}" aria-pressed="${key === type}">${label}</button>`).join('')
  const show = { direction: type === 'repayment', to: type === 'transfer', party: ['borrow', 'lend', 'repayment'].includes(type), category: !FIXED[type] }
  for (const [name, visible] of Object.entries(show)) form.querySelector(`[data-field="${name}"]`).hidden = !visible
  datalist('names', history_().map(t => t.title))
  datalist('parties', txs.map(t => t.party).filter(Boolean))
  datalist('categories', [...history_().map(t => t.category), ...Object.keys(type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES)])
  updateLabels()
}
function updateLabels() {
  const type = state.type
  const inward = type === 'income' || type === 'borrow' || (type === 'repayment' && field('direction').value === 'received')
  $('#account-label').textContent = type === 'transfer' ? 'From account' : inward ? 'Received in' : 'Paid from'
  datalist('subcategories', (type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES)[field('category').value] ?? [])
}
function updatePreview() {
  const text = field('amount').value, value = evaluate(text)
  $('#preview').textContent = /[+\-*/x×÷−]/.test(text) && value !== null ? `= ${money(Math.round(value * 100))}` : ''
}
function openEntry(tx = null) {
  state.editing = tx
  form.reset()
  form.querySelectorAll('[data-error]').forEach(e => { e.textContent = '' })
  $('#calculator').hidden = true
  $('#calc-toggle').setAttribute('aria-pressed', 'false')
  $('#entry-title').textContent = tx ? 'Edit transaction' : 'Add transaction'
  field('to').innerHTML = '<option value="">Select…</option>' + options(ACCOUNTS.filter(a => a.kind !== 'debit'))
  field('account').innerHTML = options(ACCOUNTS)
  field('account').value = tx?.account ?? 'cash'
  setType(tx?.type ?? 'expense')
  const now = inputDateTime(new Date())
  state.openedAt = tx ? inputDateTime(new Date(tx.occurredAt)) : state.date === today ? now : `${state.date}T${now.slice(11)}`
  field('when').value = state.openedAt
  if (tx) {
    for (const key of ['title', 'to', 'party', 'direction', 'subcategory', 'notes']) field(key).value = tx[key] ?? (key === 'direction' ? 'paid' : '')
    field('category').value = FIXED[tx.type] ? '' : tx.category
    field('amount').value = tx.amount / 100
    updateLabels()
  }
  updatePreview()
  $('#entry').showModal()
  field('amount').focus()
}
function save(event) {
  event.preventDefault()
  const type = state.type, value = evaluate(field('amount').value), fixed = FIXED[type]
  const v = key => field(key).value.trim()
  const needsParty = ['borrow', 'lend', 'repayment'].includes(type)
  const errors = {
    amount: value === null || value <= 0 ? 'Enter an amount greater than zero' : '',
    account: v('account') ? '' : 'Choose an account',
    to: type !== 'transfer' ? '' : !v('to') ? 'Choose a destination' : sourceId(v('account')) === sourceId(v('to')) ? 'Source and destination hold the same money' : '',
    title: v('title') ? '' : 'Enter a name',
    party: needsParty && !v('party') ? 'Enter a person or organisation' : '',
    category: !fixed && !v('category') ? 'Choose or type a category' : '',
    when: v('when') ? '' : 'Enter date and time',
  }
  for (const [key, message] of Object.entries(errors)) form.querySelector(`[data-error="${key}"]`).textContent = message
  if (Object.values(errors).some(Boolean)) return
  const old = state.editing
  const tx = {
    id: old?.id ?? `tx-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    type, title: v('title'), amount: Math.round(value * 100), account: v('account'),
    to: type === 'transfer' ? v('to') : undefined,
    party: needsParty ? v('party') : undefined,
    direction: type === 'repayment' ? v('direction') : undefined,
    category: fixed ?? v('category'),
    subcategory: fixed ? undefined : v('subcategory') || undefined,
    notes: v('notes') || undefined,
    occurredAt: old && v('when') === state.openedAt ? old.occurredAt : new Date(v('when')).toISOString(),
    createdAt: old?.createdAt ?? new Date().toISOString(),
  }
  txs = [...txs.filter(t => t.id !== tx.id), tx]
  state.date = dayKey(new Date(tx.occurredAt))
  $('#entry').close()
  render()
}
function remove(tx) {
  txs = txs.filter(t => t !== tx)
  state.deleted = tx
  $('#toast-text').textContent = `Deleted “${tx.title}”`
  $('#toast').hidden = false
  clearTimeout(state.toastTimer)
  state.toastTimer = setTimeout(() => { $('#toast').hidden = true }, 6000)
  render()
}
function showInfo(title, html) {
  $('#info-title').textContent = title
  $('#info-body').innerHTML = html
  $('#info').showModal()
}
/* ---- Navigation and theme ---- */
function route() {
  const path = location.hash.replace(/^#\/?/, '')
  const page = NAV.find(n => n[0] === path)
  $('#dashboard').hidden = path !== ''
  $('#placeholder').hidden = path === ''
  $('#placeholder-title').textContent = page ? page[1] : 'Page not found'
  document.querySelectorAll('[data-route]').forEach(a => a.classList.toggle('active', a.dataset.route === path))
  if ($('#info').open) $('#info').close()
}
const link = ([path, label, ic]) => `<a href="#/${path}" data-route="${path}" title="${label}">${icon(ic, 18)}<span class="label">${label}</span></a>`
function setTheme(dark) {
  document.documentElement.classList.toggle('dark', dark)
  $('#theme').innerHTML = icon(dark ? 'sun' : 'moon')
}
function savedTheme() {
  try { return localStorage.getItem('fm-theme') } catch { return null }
}
/* ---- Setup ---- */
document.querySelectorAll('[data-icon]').forEach(el => { el.innerHTML = icon(el.dataset.icon, Number(el.dataset.size) || 18) })
$('#side-nav').innerHTML = NAV.map(link).join('')
$('#mobile-nav').innerHTML = `${NAV.slice(0, 2).map(link).join('')}<button type="button" class="fab add" aria-label="Add Transaction">${icon('plus', 24)}</button>${link(NAV[2])}<button type="button" class="more">${icon('menu', 20)}More</button>`
$('#calculator').innerHTML = `<button type="button" class="btn wide" data-key="clear">Clear</button><button type="button" class="btn wide" data-key="back">⌫</button>` + ['7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '−', '.', '0', '=', '+'].map(k => `<button type="button" class="btn${'÷×−+='.includes(k) ? ' transfer' : ''}" data-key="${k}">${k}</button>`).join('')
setTheme(savedTheme() ? savedTheme() === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches)
document.body.classList.toggle('collapsed', innerWidth < 1280)
$('#theme').onclick = () => {
  const dark = !document.documentElement.classList.contains('dark')
  try { localStorage.setItem('fm-theme', dark ? 'dark' : 'light') } catch { /* storage blocked */ }
  setTheme(dark)
}
$('#collapse').onclick = () => document.body.classList.toggle('collapsed')
$('#prev').onclick = () => { state.date = shiftDay(state.date, -1); render() }
$('#next').onclick = () => { state.date = shiftDay(state.date, 1); render() }
$('#go-today').onclick = () => { state.date = today; render() }
$('#date').onchange = e => { if (e.target.value) state.date = e.target.value; render() }
$('#day-q').oninput = render
$('#add-account').onclick = () => showInfo('Add account', '<p class="muted">Adding and managing accounts arrives in a later phase.</p>')
$('#undo').onclick = () => { txs.push(state.deleted); $('#toast').hidden = true; render() }
$('#global-q').oninput = e => {
  const q = e.target.value, list = $('#global-results')
  list.hidden = !q.trim()
  const found = txs.filter(t => matches(t, q)).sort(newestFirst).slice(0, 6)
  list.innerHTML = found.map(t => `<li><button type="button" data-jump="${dayKey(new Date(t.occurredAt))}"><span class="grow truncate">${esc(t.title)}<br><span class="muted small">${fromKey(dayKey(new Date(t.occurredAt))).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} · ${esc(t.category)}</span></span><span>${money(t.amount)}</span></button></li>`).join('') || '<li class="pad muted">No transactions found</li>'
}
document.addEventListener('click', e => {
  const el = e.target.closest('button')
  const pop = el?.dataset.pop
  document.querySelectorAll('.popover .dropdown').forEach(d => { if (pop === d.id) d.hidden = !d.hidden; else if (!d.parentElement.contains(e.target)) d.hidden = true })
  if (!e.target.closest('#global-search')) $('#global-results').hidden = true
  if (!el) return
  const tx = txs.find(t => t.id === el.closest('[data-id]')?.dataset.id)
  if (el.matches('.add') || el.dataset.action === 'add') { if (location.hash && location.hash !== '#/') location.hash = '#/'; openEntry() }
  else if (el.dataset.action === 'edit') openEntry(tx)
  else if (el.dataset.action === 'delete') remove(tx)
  else if (el.dataset.action === 'clear') { state.filter = 'All'; $('#day-q').value = ''; render() }
  else if (el.dataset.filter) { state.filter = el.dataset.filter; render() }
  else if (el.dataset.jump) { state.date = el.dataset.jump; $('#global-q').value = ''; $('#global-results').hidden = true; location.hash = '#/'; render() }
  else if (el.matches('.close')) el.closest('dialog').close()
  else if (el.matches('.more')) showInfo('Menu', `<nav class="menu">${NAV.slice(3).map(link).join('')}</nav>`)
})
document.addEventListener('keydown', e => { if (e.key === 'Escape') document.querySelectorAll('.dropdown').forEach(d => { d.hidden = true }) })
$('#types').onclick = e => {
  const type = e.target.closest('[data-type]')?.dataset.type
  if (!type) return
  e.stopPropagation()
  field('category').value = field('subcategory').value = ''
  setType(type)
}
$('#calc-toggle').onclick = () => {
  const calc = $('#calculator')
  calc.hidden = !calc.hidden
  $('#calc-toggle').setAttribute('aria-pressed', String(!calc.hidden))
}
$('#calculator').onclick = e => {
  const key = e.target.closest('[data-key]')?.dataset.key, input = field('amount')
  if (!key) return
  if (key === 'clear') input.value = ''
  else if (key === 'back') input.value = input.value.slice(0, -1)
  else if (key === '=') input.value = evaluate(input.value) ?? input.value
  else if ('÷×−+'.includes(key)) { if (input.value) input.value = input.value.replace(/[÷×−+*/-]$/, '') + key }
  else input.value += key
  updatePreview()
}
field('amount').oninput = updatePreview
field('direction').onchange = updateLabels
field('category').oninput = () => { field('subcategory').value = ''; updateLabels() }
/* Picking a previously used name fills in the rest. */
field('title').oninput = () => {
  const past = history_().find(t => t.title === field('title').value)
  if (!past || state.editing) return
  if (!FIXED[state.type]) field('category').value = past.category
  for (const key of ['account', 'to', 'party', 'subcategory']) field(key).value = past[key] ?? ''
  updateLabels()
}
form.onsubmit = save
window.addEventListener('hashchange', route)
/* Roll over to the new day at midnight. */
setInterval(() => {
  const now = dayKey(new Date())
  if (now === today) return
  if (state.date === today) state.date = now
  today = now
  render()
}, 30000)
route()
render()
