const loginView = document.querySelector("#login-view");
const catalogView = document.querySelector("#catalog-view");
const loginForm = document.querySelector("#login-form");
const loginInput = document.querySelector("#login-input");
const passwordInput = document.querySelector("#password-input");
const loginError = document.querySelector("#login-error");
const userBox = document.querySelector("#user-box");
const userName = document.querySelector("#user-name");
const logoutBtn = document.querySelector("#logout-btn");
const products = document.querySelector("#products");
const status = document.querySelector("#status");
const next = document.querySelector("#next");
const previous = document.querySelector("#previous");
const infoPage = document.querySelector(".page-info");

let current = 1;

function getToken() {
  return localStorage.getItem("token");
}

function decodePayload(token) {
  const payload = token.split(".")[1];
  const base64 = payload.replaceAll("-", "+").replaceAll("_", "/");
  const json = atob(base64);
  return JSON.parse(json);
}

function showLogin() {
  localStorage.removeItem("token");
  catalogView.hidden = true;
  userBox.hidden = true;
  loginView.hidden = false;
}

function showCatalog() {
  const payload = decodePayload(getToken());
  userName.textContent = payload.login;
  loginView.hidden = true;
  catalogView.hidden = false;
  userBox.hidden = false;
  load(1);
}

function formatPrice(value) {
  return value.toLocaleString("en-US", { style: "currency", currency: "USD" });
}

function createCard(product) {
  const notAvailable = product.stock_quantity === 0;
  const lowStock = product.stock_quantity > 0 && product.stock_quantity <= product.min_stock_level;
  const onSale = product.sale_price !== null;
  const featured = product.is_featured === 1;

  let className = "product";
  if (featured) {
    className += " featured";
  }
  if (lowStock) {
    className += " low-stock";
  }

  let mark = "";
  if (featured) {
    mark = `<span class="label label-featured">Featured</span>`;
  } else if (onSale) {
    const percent = Math.round((1 - product.sale_price / product.price) * 100);
    mark = `<span class="label label-sale">-${percent}%</span>`;
  }

  let price = formatPrice(product.price);
  if (onSale) {
    price = `
      <span class="sale">${formatPrice(product.sale_price)}</span>
      <span class="old-price">${formatPrice(product.price)}</span>`;
  }

  let stock = `<p class="stock in-stock">In stock · ${product.stock_quantity} pcs</p>`;
  if (notAvailable) {
    stock = `<p class="stock out">Out of stock</p>`;
  } else if (lowStock) {
    stock = `<p class="stock low">Low stock · ${product.stock_quantity} pcs</p>`;
  }

  let weight = "-";
  if (product.weight !== null) {
    weight = product.weight + " kg";
  }

  return `
    <li class="${className}">
      <div class="product-thumb"></div>
      <div class="product-info">
        <div class="product-top">
          <h2 class="product-title">${product.name}</h2>
          ${mark}
        </div>
        <p class="product-desc">${product.description}</p>
        <dl class="product-specs">
          <div><dt>SKU</dt><dd>${product.sku}</dd></div>
          <div><dt>Rating</dt><dd>${product.rating_average} / 5 (${product.rating_count})</dd></div>
          <div><dt>Weight</dt><dd>${weight}</dd></div>
        </dl>
      </div>
      <div class="product-side">
        <p class="price">${price}</p>
        ${stock}
        <button type="button" class="btn btn-primary">Add to wishlist</button>
      </div>
    </li>
  `;
}

async function load(page) {
  previous.disabled = true;
  next.disabled = true;

  try {
    const response = await fetch("/api/products?page=" + page + "&limit=12", {
      headers: { Authorization: "Bearer " + getToken() }
    });

    if (response.status === 401) {
      showLogin();
      return;
    }

    if (!response.ok) {
      status.textContent = "Failed to load products";
      return;
    }

    const result = await response.json();
    const data = result.data;
    const pagination = result.pagination;

    let html = "";
    for (const product of data) {
      html += createCard(product);
    }
    products.innerHTML = html;

    status.textContent = "Showing " + data.length + " of " + pagination.total + " products";
    infoPage.textContent = pagination.page + " / " + pagination.totalPages;
    current = pagination.page;
    previous.disabled = !pagination.hasPrev;
    next.disabled = !pagination.hasNext;
  } catch (error) {
    status.textContent = "Failed to load products";
  }
}

async function login(event) {
  event.preventDefault();
  loginError.textContent = "";

  const response = await fetch("/auth", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ login: loginInput.value, password: passwordInput.value })
  });

  if (!response.ok) {
    loginError.textContent = "Wrong login or password";
    return;
  }

  const result = await response.json();
  localStorage.setItem("token", result.token);
  loginForm.reset();
  showCatalog();
}

function goPrevious() {
  load(current - 1);
}

function goNext() {
  load(current + 1);
}

loginForm.addEventListener("submit", login);
logoutBtn.addEventListener("click", showLogin);
previous.addEventListener("click", goPrevious);
next.addEventListener("click", goNext);

if (getToken()) {
  showCatalog();
} else {
  showLogin();
}
