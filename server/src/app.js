import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import cookieParser from "cookie-parser";

dotenv.config();

import authRoutes from "./routes/authroutes.js";
import postRoutes from "./routes/postroutes.js";
import likeRoutes from "./routes/likeroutes.js";
import followRoutes from "./routes/followroutes.js";
import aiRoutes from "./routes/aiRoutes.js";
import convRoutes from "./routes/convRoutes.js";
import profileRoutes from "./routes/profileRoutes.js";
import languageRoutes from "./routes/languageRoutes.js";
import storyRoutes from "./routes/storyRoutes.js";
import contactRoutes from "./routes/contactRoutes.js";

const app = express();

app.use(
  cors({
    origin: "http://localhost:3000",
    credentials: true,
  })
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.use("/api/auth", authRoutes);
app.use("/api/posts",postRoutes);
app.use("/api/likes",likeRoutes);
app.use("/api/follow",followRoutes);
app.use("/api/ai",aiRoutes);
app.use("/api/conversation",convRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/language", languageRoutes);
app.use("/api/stories", storyRoutes);
app.use("/api/contact", contactRoutes);

app.get("/", (req, res) => {
  res.status(200).json({
      success: true,
      message: "Instagram clone api is running successfully",
  });
});


export default app;