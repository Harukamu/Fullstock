import express from "express";
import cookieParser from "cookie-parser";
import expressLayouts from "express-ejs-layouts";
import { fileURLToPath } from "url";
import path, { dirname, join } from "path";
import fs from "node:fs/promises";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const port = 3000;

// EJS + Layouts
app.set("view engine", "ejs");
app.set("views", join(__dirname, "../views"));
app.use(expressLayouts);
app.set("layout", "layouts/layout"); // views/layouts/layout.ejs

// Static + parsers
app.use(express.static(join(__dirname, "../public")));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(cookieParser());

// Helpers de datos
async function loadProducts() {
  const json = await fs.readFile(join(__dirname, "../data/products.json"), "utf8");
  return JSON.parse(json);
}
function getCart(req) {
  try { return JSON.parse(req.cookies.cart || "[]"); } catch { return []; }
}
function setCart(res, cart) {
  res.cookie("cart", JSON.stringify(cart), { httpOnly: true });
}

// ---------- RUTAS DE PÁGINAS ----------

//Home: categorías (cards), sección Promesa y footer
app.get("/", async (req, res) => {
  res.render("home", {
    layout: "layouts/layout",
    title: "Home",
    pageCSS: ["/styles/components/hero.css", 
      "/styles/components/promise.css", 
      "/styles/components/categories.css"]
  });
});

app.get("/tienda", (req, res) => {
  res.render("tienda", {
    layout: "layouts/layout",
    title: "Tienda",
    pageCSS: "/styles/components/tienda.css"
  });
});

// // Categories: /categories/:category  (polos|tazas|stickers)

app.get("/categories/:category", async (req, res) => {
  const { category } = req.params;
  const { min, max } = req.query; 
  const products = await loadProducts();
  // Filtrar productos según categoría
  let filtered = products.filter(p => p.category === category);
  if (min) filtered = filtered.filter(p => p.price >= parseFloat(min));
  if (max) filtered = filtered.filter(p => p.price <= parseFloat(max));

  res.render("category", {
    layout: "layouts/layout",
    title: category.charAt(0).toUpperCase() + category.slice(1),
    category,
    products: filtered,
    pageCSS: ["/styles/components/product.css"] // tu CSS genérico
  });
});

app.get("/company", (req, res) => {
  res.render("company", {
    layout: "layouts/layout", // si usas express-ejs-layouts
    title: "Compañía",
    pageCSS: "/styles/components/company.css"
  });
});
// Product: /product/:id
app.get("/product/:id", async (req, res) => {
  const { id } = req.params;
  const products = await loadProducts();
  const product = products.find(p => p.id === id);
  if (!product) return res.status(404).send("Producto no encontrado");
  res.render("product", {  
    layout: "layouts/layout",
    title: product.name,
    product,
    pageCSS: "/styles/components/product.css"
  });
});

// Cart: ver carrito
app.get("/cart", async (req, res) => {
  const products = await loadProducts();
  const cartItems = getCart(req).map(item => {
    const p = products.find(prod => prod.id === item.id);
    return p ? { ...p, qty: item.qty } : null;
  }).filter(Boolean);

  const total = cartItems.reduce((acc, it) => acc + it.price * it.qty, 0);
  res.render("cart", { cartItems, total,
     pageCSS: "/styles/components/cart.css"
   });
});

// // ---------- ACCIONES DEL CARRITO (form POST) ----------

// Agregar al carrito (desde Product o Category)
app.post("/cart/add/:id", (req, res) => {
  const { id } = req.params;
  const qty = Math.max(1, parseInt(req.body.qty || "1"));
  const cart = getCart(req);
  const found = cart.find(i => i.id === id);
  if (found) found.qty += qty;
  else cart.push({ id, qty });
  setCart(res, cart);
  res.redirect("/cart");
});

// Actualizar cantidades (+/-)
app.post("/cart/update", (req, res) => {
  const { id, qty } = req.body;
  const newQty = Math.max(1, parseInt(qty));
  const cart = getCart(req).map(i => i.id === id ? { ...i, qty: newQty } : i);
  setCart(res, cart);
  res.redirect("/cart");
});

// Eliminar ítem (Tarea 4)
app.post("/cart/remove", (req, res) => {
  const { id } = req.body; // <input type="hidden" name="id" ...>
  const cart = getCart(req).filter(i => i.id !== id);
  setCart(res, cart);
  res.redirect("/cart");
});

// Checkout
app.get("/checkout", async (req, res) => {
  const products = await loadProducts();
  const cartItems = getCart(req).map(item => {
    const p = products.find(prod => prod.id === item.id);
    return p ? { ...p, qty: item.qty } : null;
  }).filter(Boolean);

  const total = cartItems.reduce((acc, it) => acc + it.price * it.qty, 0);

  res.render("checkout", {
    layout: "layouts/layout",
    title: "Checkout",
    cartItems,
    total,
    pageCSS: "/styles/components/checkout.css"
  });
});

// Confirmar orden (POST)
app.post("/thanks", (req, res) => {
  // Generar número aleatorio de 20 dígitos
  let codigo = "";
  for (let i = 0; i < 20; i++) {
    codigo += Math.floor(Math.random() * 10);
  }

  // Vaciar el carrito al confirmar compra (opcional)
  setCart(res, []);

  res.render("thanks", {
    layout: "layouts/layout",
    title: "Gracias por tu compra",
    codigo, // aquí mandamos el código correcto
    pageCSS: "/styles/components/thanks.css"
  });
});

// Login / Signup (vistas)
app.get("/login", (req, res) => res.render("login",{
  pageCSS: "/styles/auth.css"
}));
app.get("/signup", (req, res) => res.render("signup",{
  pageCSS: "/styles/auth.css"
}));

app.listen(port, () => {
  console.log(`Servidor corriendo en http://localhost:${port}`);
});