import { io } from "socket.io-client";

const URL = process.env.BACKEND_URL;

export const socket = io(URL || "http://localhost:5000", {
  autoConnect: false,
  transports: ["websocket"],
  withCredentials: true,
});
