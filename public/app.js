const loginView = document.getElementById('login-view')
const mainView = document.getElementById('main-view')
const loginForm = document.getElementById('login-form')
const loginError = document.getElementById('login-error')
const userName = document.getElementById('user-name')
const logoutBtn = document.getElementById('logout-btn')
const searchForm = document.getElementById('search-form')
const statusText = document.getElementById('status')
const itemsList = document.getElementById('items')
const prevBtn = document.getElementById('prev-btn')
const nextBtn = document.getElementById('next-btn')
const pageInfo = document.getElementById('page-info')

const state = { page: 1, limit: 12, search: '' }

function getToken() {
  return localStorage.getItem('token')
}

function decodePayload(token) {
  const body = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
  return JSON.parse(atob(body))
}

function showLogin() {
  localStorage.removeItem('token')
  mainView.hidden = true
  loginView.hidden = false
}

function showMain() {
  userName.textContent = decodePayload(getToken()).login
  loginView.hidden = true
  mainView.hidden = false
  loadItems()
}

async function apiGet(path) {
  const response = await fetch(path, {
    headers: { Authorization: `Bearer ${getToken()}` }
  })
  if (response.status === 401) {
    showLogin()
    throw new Error('Сесія завершилась')
  }
  if (!response.ok) throw new Error('Не вдалося завантажити дані')
  return response.json()
}

function renderItems(items) {
  itemsList.innerHTML = ''
  for (const item of items) {
    const li = document.createElement('li')
    li.innerHTML = `
      <img src="${item.thumbnail}" alt="">
      <h3>${item.title}</h3>
      <p>$${item.price}</p>
    `
    itemsList.append(li)
  }
}

function renderPagination(total) {
  const pages = Math.max(1, Math.ceil(total / state.limit))
  pageInfo.textContent = `${state.page} / ${pages}`
  prevBtn.disabled = state.page <= 1
  nextBtn.disabled = state.page >= pages
}

async function loadItems() {
  statusText.textContent = 'Завантаження...'
  const params = new URLSearchParams(state)
  try {
    const data = await apiGet(`/api/items?${params}`)
    renderItems(data.items)
    renderPagination(data.total)
    statusText.textContent = data.items.length ? '' : 'Нічого не знайдено'
  } catch (error) {
    statusText.textContent = error.message
  }
}

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault()
  loginError.textContent = ''
  const response = await fetch('/auth', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(Object.fromEntries(new FormData(loginForm)))
  })
  if (!response.ok) {
    loginError.textContent = 'Неправильний логін або пароль'
    return
  }
  const { token } = await response.json()
  localStorage.setItem('token', token)
  loginForm.reset()
  showMain()
})

logoutBtn.addEventListener('click', showLogin)

searchForm.addEventListener('submit', (event) => {
  event.preventDefault()
  state.search = new FormData(searchForm).get('search').trim()
  state.page = 1
  loadItems()
})

prevBtn.addEventListener('click', () => {
  state.page--
  loadItems()
})

nextBtn.addEventListener('click', () => {
  state.page++
  loadItems()
})

if (getToken()) showMain()
else showLogin()
