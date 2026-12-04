const express = require("express");
const { createClient } = require("@supabase/supabase-js");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error("Supabase configuration is missing");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);
app.use(async (req, res, next) => {
  if (req.path === "/" || req.path === "/health") {
    return next();
  }

  const token = req.headers.authorization?.replace("Bearer ", "");

  if (!token) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const { data, error } = await supabase.auth.getUser(token);

  if (error || !data.user) {
    return res.status(401).json({ error: "Invalid session" });
  }

  req.user = data.user;
  next();
});
app.get("/", (req, res) => {
  res.json({
    status: "success",
    message: "Medical Center API is running"
  });
});

app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

app.listen(PORT, "0.0.0.0", () => {
  console.log("Medical Center API started");
});
