const express = require("express");
const session = require("express-session");
const path = require("path");
const fs = require("fs");
const multer = require("multer");
const os = require("os");

const app = express();

/* ===== PATH ===== */
const PUBLIC_PATH = path.join(__dirname, "../public");
const DATA_PATH = path.join(__dirname, "data/users.json");
const MUSIC_PATH = path.join(__dirname, "uploads/music");

/* ===== FAMILY GATE PASSWORD ===== */
const FAMILY_GATE_PASSWORD = process.env.FAMILY_GATE_PASSWORD || "myra-family";

/* ===== MIDDLEWARE ===== */
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

/* REQUIRED FOR PUBLIC HOSTING */
app.set("trust proxy", 1);

app.use(session({
  secret: "spotify-secret",
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: "lax",
    secure: false
  }
}));

/* ===== STATIC FILES ===== */
app.use("/public", express.static(PUBLIC_PATH));

/* ===== AUTO CREATE FOLDERS ===== */
if (!fs.existsSync(MUSIC_PATH)) {
  fs.mkdirSync(MUSIC_PATH, { recursive: true });
}

if (!fs.existsSync(path.dirname(DATA_PATH))) {
  fs.mkdirSync(path.dirname(DATA_PATH), { recursive: true });
}

if (!fs.existsSync(DATA_PATH)) {
  fs.writeFileSync(
    DATA_PATH,
    JSON.stringify([{ username: "admin", password: "1234" }], null, 2)
  );
}

/* ===== FAMILY GATE (MIDDLEWARE) ===== */
function familyGate(req, res, next) {
  if (req.session.gatePassed) return next();

  res.send(`
    <html>
      <head>
        <title>Private Family App</title>
      </head>
      <body style="background:#111;color:#fff;text-align:center;padding-top:120px">
        <h2>🔒 Private Family Music</h2>
        <form method="POST" action="/gate">
          <input type="password" name="password" placeholder="Family password" required />
          <br><br>
          <button>Enter</button>
        </form>
      </body>
    </html>
  `);
}

/* ===== LOGIN AUTH ===== */
function auth(req, res, next) {
  if (!req.session.user) {
    return res.redirect("/");
  }
  next();
}

/* ===== ROUTES ===== */

/* Hide from search engines */
app.get("/robots.txt", (req, res) => {
  res.type("text/plain");
  res.send("User-agent: *\nDisallow: /");
});

/* HANDLE FAMILY GATE SUBMIT (FIXED) */
app.post("/gate", (req, res) => {
  if (req.body.password === FAMILY_GATE_PASSWORD) {
    req.session.gatePassed = true;
    return res.redirect("/");
  }
  res.send("❌ Wrong family password");
});

/* ENTRY PAGE (GATED) */
app.get("/", familyGate, (req, res) => {
  res.sendFile(path.join(PUBLIC_PATH, "login.html"));
});

/* LOGIN */
app.post("/login", (req, res) => {
  const { username, password } = req.body;
  const users = JSON.parse(fs.readFileSync(DATA_PATH, "utf-8"));

  const found = users.find(
    u => u.username === username && u.password === password
  );

  if (!found) {
    return res.send("LOGIN GAGAL");
  }

  req.session.user = username;
  res.redirect("/app");
});

/* MAIN APP */
app.get("/app", auth, (req, res) => {
  res.sendFile(path.join(PUBLIC_PATH, "app.html"));
});

/* SONG LIST */
app.get("/songs", auth, (req, res) => {
  const songs = fs.readdirSync(MUSIC_PATH);
  res.json(songs);
});

/* PRIVATE MUSIC ACCESS */
app.get("/music/:file", auth, (req, res) => {
  const filePath = path.join(MUSIC_PATH, req.params.file);

  if (!fs.existsSync(filePath)) {
    return res.status(404).send("File not found");
  }

  res.sendFile(filePath);
});

/* ===== UPLOAD ===== */
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, MUSIC_PATH);
  },
  filename: (req, file, cb) => {
    const cleanName = file.originalname
      .replace(/\[.*?\]/g, "")
      .replace(/\s+/g, " ")
      .trim();
    cb(null, cleanName);
  }
});

const upload = multer({ storage });

app.post("/upload", auth, upload.single("song"), (req, res) => {
  res.redirect("/app");
});

/* ===== START SERVER ===== */
const port = process.env.PORT || 3000;
const host = "0.0.0.0";

function getLocalIP() {
  const ifaces = os.networkInterfaces();
  for (const name of Object.keys(ifaces)) {
    for (const iface of ifaces[name]) {
      if (iface.family === "IPv4" && !iface.internal) {
        return iface.address;
      }
    }
  }
  return "localhost";
}

app.listen(port, host, () => {
  const ip = getLocalIP();
  console.log(`✅ Myra Music running at http://${ip}:${port}`);
});
